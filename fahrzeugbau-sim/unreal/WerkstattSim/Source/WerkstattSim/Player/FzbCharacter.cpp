#include "Player/FzbCharacter.h"

#include "Audio/FzbNoiseSynth.h"
#include "Camera/CameraComponent.h"
#include "Components/CapsuleComponent.h"
#include "Components/StaticMeshComponent.h"
#include "Core/FzbCompanySubsystem.h"
#include "Core/FzbGameMode.h"
#include "Core/FzbSaveGame.h"
#include "Effects/FzbSparks.h"
#include "EnhancedInputComponent.h"
#include "EnhancedInputSubsystems.h"
#include "Engine/GameInstance.h"
#include "Engine/LocalPlayer.h"
#include "GameFramework/CharacterMovementComponent.h"
#include "GameFramework/PlayerController.h"
#include "GameFramework/SpringArmComponent.h"
#include "InputAction.h"
#include "InputMappingContext.h"
#include "InputModifiers.h"
#include "Jobs/FzbJobDirector.h"
#include "Welding/FzbWeldFixture.h"
#include "Workpiece/FzbPlate.h"
#include "World/FzbShapes.h"
#include "World/FzbStation.h"

using namespace FzbShapes;

AFzbCharacter::AFzbCharacter()
{
	PrimaryActorTick.bCanEverTick = true;
	PrimaryActorTick.bTickEvenWhenPaused = true;  // Eingaben fuer das Pausemenue
	GetCapsuleComponent()->InitCapsuleSize(38.f, 90.f);

	FirstPersonCamera = CreateDefaultSubobject<UCameraComponent>(TEXT("EgoKamera"));
	FirstPersonCamera->SetupAttachment(GetCapsuleComponent());
	FirstPersonCamera->SetRelativeLocation(FVector(0.0, 0.0, 70.0));
	FirstPersonCamera->bUsePawnControlRotation = true;
	FirstPersonCamera->SetFieldOfView(85.f);

	SpringArm = CreateDefaultSubobject<USpringArmComponent>(TEXT("Kameraarm"));
	SpringArm->SetupAttachment(GetCapsuleComponent());
	SpringArm->SetRelativeLocation(FVector(0.0, 0.0, 60.0));
	SpringArm->TargetArmLength = 260.f;
	SpringArm->SocketOffset = FVector(0.0, 45.0, 10.0);
	SpringArm->bUsePawnControlRotation = true;

	ThirdPersonCamera = CreateDefaultSubobject<UCameraComponent>(TEXT("VerfolgerKamera"));
	ThirdPersonCamera->SetupAttachment(SpringArm);
	ThirdPersonCamera->SetAutoActivate(false);

	Sparks = CreateDefaultSubobject<UFzbSparksComponent>(TEXT("Schleiffunken"));
	Sparks->SetupAttachment(GetCapsuleComponent());

	GrinderSound = CreateDefaultSubobject<UFzbNoiseSynthComponent>(TEXT("Schleifgeraeusch"));
	GrinderSound->SetupAttachment(GetCapsuleComponent());

	bUseControllerRotationYaw = true;
	GetCharacterMovement()->MaxWalkSpeed = 380.f;
	GetCharacterMovement()->NavAgentProps.bCanCrouch = false;
}

void AFzbCharacter::BeginPlay()
{
	Super::BeginPlay();
	// Einfacher Koerper fuer die Verfolgerperspektive (Graybox)
	USceneComponent* Cap = GetCapsuleComponent();
	BodyMeshes.Add(Add(this, Cap, Cylinder(), FVector(0, 0, -20), FVector(50, 36, 120), FLinearColor(0.08f, 0.12f, 0.3f), FRotator::ZeroRotator, false));
	BodyMeshes.Add(Add(this, Cap, Sphere(), FVector(0, 0, 62), FVector(24, 24, 27), FLinearColor(0.75f, 0.55f, 0.42f), FRotator::ZeroRotator, false));
	BodyMeshes.Add(Add(this, Cap, Cube(), FVector(0, 0, -82), FVector(40, 30, 16), Col::Rubber, FRotator::ZeroRotator, false));
	HelmetMesh = Box(this, Cap, FVector(8, 0, 66), FVector(14, 26, 30), FLinearColor(0.05f, 0.05f, 0.06f), FRotator::ZeroRotator, false);
	HelmetMesh->SetVisibility(false);
	BodyMeshes.Add(HelmetMesh);

	HeldTool = Box(this, FirstPersonCamera, FVector(40, 22, -22), FVector(18, 6, 6), Col::Red, FRotator::ZeroRotator, false);
	HeldTool->SetCastShadow(false);

	GrinderSound->SetVoice(EFzbSynthVoice::Grinder);
	GrinderSound->SetLevel(0.f);

	// Gespeicherte Steuerungseinstellungen
	if (const UFzbCompanySubsystem* Co = GetGameInstance() ? GetGameInstance()->GetSubsystem<UFzbCompanySubsystem>() : nullptr)
	{
		if (const UFzbSaveGame* Sv = Co->GetSave())
		{
			LookSensitivity = FMath::Clamp(Sv->MouseSensitivity, 0.25f, 8.f);
			TorchSensitivity = FMath::Clamp(Sv->TorchSensitivity, 0.1f, 8.f);
		}
	}
	GrinderSound->Start();

	UpdateViewMode();
	UpdateHeldToolVisual();
}

void AFzbCharacter::CreateInput()
{
	if (MappingContext) return;
	MappingContext = NewObject<UInputMappingContext>(this, TEXT("IMC_Werkstatt"));

	MoveAction = NewObject<UInputAction>(this, TEXT("IA_Bewegen"));
	MoveAction->ValueType = EInputActionValueType::Axis2D;
	LookAction = NewObject<UInputAction>(this, TEXT("IA_Blick"));
	LookAction->ValueType = EInputActionValueType::Axis2D;
	LookPadAction = NewObject<UInputAction>(this, TEXT("IA_BlickPad"));
	LookPadAction->ValueType = EInputActionValueType::Axis2D;
	WheelAction = NewObject<UInputAction>(this, TEXT("IA_Mausrad"));
	WheelAction->ValueType = EInputActionValueType::Axis1D;
	PrimaryAction = NewObject<UInputAction>(this, TEXT("IA_Benutzen"));
	PrimaryAction->ValueType = EInputActionValueType::Boolean;

	auto Swizzle = [this]() { return NewObject<UInputModifierSwizzleAxis>(this); };
	auto Negate = [this]() { return NewObject<UInputModifierNegate>(this); };

	// WASD: W/S liefern Y, A/D liefern X
	MappingContext->MapKey(MoveAction, EKeys::D);
	MappingContext->MapKey(MoveAction, EKeys::A).Modifiers.Add(Negate());
	MappingContext->MapKey(MoveAction, EKeys::W).Modifiers.Add(Swizzle());
	{
		FEnhancedActionKeyMapping& S = MappingContext->MapKey(MoveAction, EKeys::S);
		S.Modifiers.Add(Swizzle());
		S.Modifiers.Add(Negate());
	}
	MappingContext->MapKey(MoveAction, EKeys::Gamepad_Left2D);

	// Maus: Rohwerte (Y positiv = Maus nach vorne). Die Umrechnung in Grad erfolgt in TickWalk.
	MappingContext->MapKey(LookAction, EKeys::Mouse2D);
	MappingContext->MapKey(LookPadAction, EKeys::Gamepad_Right2D);
	MappingContext->MapKey(WheelAction, EKeys::MouseWheelAxis);
	MappingContext->MapKey(PrimaryAction, EKeys::LeftMouseButton);
	MappingContext->MapKey(PrimaryAction, EKeys::Gamepad_RightTrigger);
}

void AFzbCharacter::SetupPlayerInputComponent(UInputComponent* PlayerInputComponent)
{
	Super::SetupPlayerInputComponent(PlayerInputComponent);
	CreateInput();
	UEnhancedInputComponent* EIC = Cast<UEnhancedInputComponent>(PlayerInputComponent);
	if (!EIC)
	{
		UE_LOG(LogTemp, Error, TEXT("Enhanced Input ist nicht aktiv (Config/DefaultInput.ini pruefen)."));
		return;
	}
	EIC->BindAction(MoveAction, ETriggerEvent::Triggered, this, &AFzbCharacter::OnMove);
	EIC->BindAction(LookAction, ETriggerEvent::Triggered, this, &AFzbCharacter::OnLook);
	EIC->BindAction(LookPadAction, ETriggerEvent::Triggered, this, &AFzbCharacter::OnLookPad);
	EIC->BindAction(WheelAction, ETriggerEvent::Triggered, this, &AFzbCharacter::OnWheel);
	EIC->BindAction(PrimaryAction, ETriggerEvent::Started, this, &AFzbCharacter::OnPrimaryStarted);
	EIC->BindAction(PrimaryAction, ETriggerEvent::Completed, this, &AFzbCharacter::OnPrimaryCompleted);
}

void AFzbCharacter::PawnClientRestart()
{
	Super::PawnClientRestart();
	CreateInput();
	if (APlayerController* PC = Cast<APlayerController>(GetController()))
	{
		if (UEnhancedInputLocalPlayerSubsystem* Sub = ULocalPlayer::GetSubsystem<UEnhancedInputLocalPlayerSubsystem>(PC->GetLocalPlayer()))
		{
			Sub->ClearAllMappings();
			Sub->AddMappingContext(MappingContext, 0);
		}
	}
}

void AFzbCharacter::OnMove(const FInputActionValue& Value) { MoveInput += Value.Get<FVector2D>(); }
void AFzbCharacter::OnLook(const FInputActionValue& Value) { LookInput += Value.Get<FVector2D>(); }
void AFzbCharacter::OnLookPad(const FInputActionValue& Value)
{
	const float Dt = GetWorld() ? GetWorld()->GetDeltaSeconds() : 0.016f;
	LookInput += Value.Get<FVector2D>() * 160.f * Dt;
}
void AFzbCharacter::OnWheel(const FInputActionValue& Value) { WheelInput += Value.Get<float>(); }
void AFzbCharacter::OnPrimaryStarted(const FInputActionValue&)
{
	bPrimaryHeld = true;
	bPrimaryJustPressed = true;
}
void AFzbCharacter::OnPrimaryCompleted(const FInputActionValue&) { bPrimaryHeld = false; }

AFzbJobDirector* AFzbCharacter::GetDirector() const
{
	const AFzbGameMode* GM = GetWorld() ? GetWorld()->GetAuthGameMode<AFzbGameMode>() : nullptr;
	return GM ? GM->GetDirector() : nullptr;
}

void AFzbCharacter::SetControlMode(EFzbControlMode NewMode)
{
	Mode = NewMode;
	bPrimaryHeld = false;
	MoveInput = FVector2D::ZeroVector;
	LookInput = FVector2D::ZeroVector;
	GrinderSound->SetLevel(0.f);
}

void AFzbCharacter::GivePPE()
{
	bHasHelmet = true;
	bHasGloves = true;
	bHasGlasses = true;
	HelmetMesh->SetVisibility(bThirdPerson);
}

void AFzbCharacter::GiveTools()
{
	bHasTools = true;
}

FText AFzbCharacter::ToolName(EFzbTool InTool)
{
	switch (InTool)
	{
	case EFzbTool::Hand: return NSLOCTEXT("Fzb", "ToolHand", "Hand");
	case EFzbTool::Grinder: return NSLOCTEXT("Fzb", "ToolGrinder", "Winkelschleifer");
	case EFzbTool::Torch: return NSLOCTEXT("Fzb", "ToolTorch", "MAG-Brenner");
	case EFzbTool::Caliper: return NSLOCTEXT("Fzb", "ToolCaliper", "Messschieber/Winkel");
	case EFzbTool::FilletGauge: return NSLOCTEXT("Fzb", "ToolGauge", "Kehlnahtlehre");
	case EFzbTool::WireBrush: return NSLOCTEXT("Fzb", "ToolBrush", "Drahtbürste");
	default: return FText::GetEmpty();
	}
}

void AFzbCharacter::Tick(float DeltaSeconds)
{
	Super::Tick(DeltaSeconds);
	APlayerController* PC = Cast<APlayerController>(GetController());
	AFzbJobDirector* Director = GetDirector();
	const bool bPauseKey = PC && (PC->WasInputKeyJustPressed(EKeys::Escape) || PC->WasInputKeyJustPressed(EKeys::P) ||
								  PC->WasInputKeyJustPressed(EKeys::Gamepad_Special_Right));
	if (PC && Director && bPauseKey && Mode != EFzbControlMode::Panel)
	{
		Director->OpenPauseMenu(this);
	}
	else if (PC && Director)
	{
		switch (Mode)
		{
		case EFzbControlMode::Walk: TickWalk(PC, DeltaSeconds); break;
		case EFzbControlMode::Panel: Director->HandlePanelInput(PC); break;
		case EFzbControlMode::Position: TickPosition(PC, DeltaSeconds); break;
		case EFzbControlMode::Torch: TickTorch(PC, DeltaSeconds); break;
		}
	}
	if (Mode != EFzbControlMode::Walk || !bPrimaryHeld || Tool != EFzbTool::Grinder)
	{
		GrinderSound->SetLevel(0.f);
	}
	UpdateHelmetPostProcess();
	MoveInput = FVector2D::ZeroVector;
	LookInput = FVector2D::ZeroVector;
	WheelInput = 0.f;
	bPrimaryJustPressed = false;
}

void AFzbCharacter::TickWalk(APlayerController* PC, float Dt)
{
	AFzbJobDirector* Director = GetDirector();

	// Bewegen und Umsehen
	if (!MoveInput.IsNearlyZero())
	{
		const FRotator Yaw(0.0, GetControlRotation().Yaw, 0.0);
		AddMovementInput(FRotationMatrix(Yaw).GetUnitAxis(EAxis::X), MoveInput.Y);
		AddMovementInput(FRotationMatrix(Yaw).GetUnitAxis(EAxis::Y), MoveInput.X);
	}
	if (!LookInput.IsNearlyZero())
	{
		FRotator R = PC->GetControlRotation();
		R.Yaw += LookInput.X * LookSensitivity;
		R.Pitch = FMath::ClampAngle(R.Pitch + LookInput.Y * LookSensitivity, -85.0, 85.0);
		PC->SetControlRotation(R);
	}

	UpdateFocus();

	if (PC->WasInputKeyJustPressed(EKeys::E) || PC->WasInputKeyJustPressed(EKeys::Gamepad_FaceButton_Bottom))
	{
		if (AActor* F = FocusActor.Get())
		{
			Director->Interact(F, this);
			return;
		}
	}
	if (PC->WasInputKeyJustPressed(EKeys::Tab)) Director->ToggleJobSheet(this);
	if (PC->WasInputKeyJustPressed(EKeys::F1)) Director->ToggleHelp();
	if (PC->WasInputKeyJustPressed(EKeys::V))
	{
		bThirdPerson = !bThirdPerson;
		UpdateViewMode();
	}
	if (PC->WasInputKeyJustPressed(EKeys::H) || PC->WasInputKeyJustPressed(EKeys::Gamepad_FaceButton_Top))
	{
		if (bHasHelmet)
		{
			bHelmetDown = !bHelmetDown;
		}
		else
		{
			Director->ShowMessage(TEXT("Du hast noch keinen Schweißhelm. Schutzausrüstung liegt im Spind."));
		}
	}
	// Werkzeugwahl 1-6
	const FKey ToolKeys[] = {EKeys::One, EKeys::Two, EKeys::Three, EKeys::Four, EKeys::Five, EKeys::Six};
	for (int32 i = 0; i < 6; ++i)
	{
		if (PC->WasInputKeyJustPressed(ToolKeys[i]))
		{
			if (i > 0 && !bHasTools && static_cast<EFzbTool>(i) != EFzbTool::Torch)
			{
				Director->ShowMessage(TEXT("Werkzeuge liegen im Werkzeugwagen (rot)."));
				continue;
			}
			Tool = static_cast<EFzbTool>(i);
			UpdateHeldToolVisual();
		}
	}
	if (PC->WasInputKeyJustPressed(EKeys::Gamepad_RightShoulder))
	{
		Tool = static_cast<EFzbTool>((static_cast<int32>(Tool) + 1) % static_cast<int32>(EFzbTool::Count));
		UpdateHeldToolVisual();
	}

	if (bPrimaryHeld) UseToolHeld(Dt, bPrimaryJustPressed);
}

bool AFzbCharacter::TraceTool(FHitResult& Hit, double Range) const
{
	const APlayerController* PC = Cast<APlayerController>(GetController());
	if (!PC) return false;
	FVector Loc;
	FRotator Rot;
	PC->GetPlayerViewPoint(Loc, Rot);
	FCollisionQueryParams Params(SCENE_QUERY_STAT(FzbTool), false, this);
	const FVector End = Loc + Rot.Vector() * (Range + (bThirdPerson ? SpringArm->TargetArmLength : 0.f));
	return GetWorld()->LineTraceSingleByChannel(Hit, Loc, End, ECC_Visibility, Params);
}

void AFzbCharacter::UpdateFocus()
{
	const APlayerController* PC = Cast<APlayerController>(GetController());
	FocusActor = nullptr;
	if (!PC) return;
	FVector Loc;
	FRotator Rot;
	PC->GetPlayerViewPoint(Loc, Rot);
	FHitResult Hit;
	FCollisionQueryParams Params(SCENE_QUERY_STAT(FzbFocus), false, this);
	const FVector End = Loc + Rot.Vector() * (260.f + (bThirdPerson ? SpringArm->TargetArmLength : 0.f));
	if (GetWorld()->LineTraceSingleByChannel(Hit, Loc, End, ECC_Camera, Params))
	{
		if (Cast<AFzbStation>(Hit.GetActor()))
		{
			FocusActor = Hit.GetActor();
		}
	}
}

void AFzbCharacter::UseToolHeld(float Dt, bool bJustPressed)
{
	AFzbJobDirector* Director = GetDirector();
	AFzbWeldFixture* Fixture = Director ? Director->GetFixture() : nullptr;
	FHitResult Hit;
	const bool bHit = TraceTool(Hit, 170.0);
	AFzbPlate* Plate = bHit ? Cast<AFzbPlate>(Hit.GetActor()) : nullptr;

	switch (Tool)
	{
	case EFzbTool::Grinder:
	{
		if (!Plate)
		{
			GrinderSound->SetLevel(0.35f);  // Leerlauf
			return;
		}
		bool bBurr = false;
		Plate->Grind(Hit.ImpactPoint, Dt, bBurr);
		GrindSeconds += Dt;
		if (!bHasGlasses && !IsHelmetDown()) GrindWithoutGlassesS += Dt;
		GrinderSound->SetLevel(0.8f);
		const FVector Tangent = FVector::CrossProduct(Hit.ImpactNormal, GetActorRightVector()).GetSafeNormal();
		Sparks->Emit(Hit.ImpactPoint, Tangent + Hit.ImpactNormal * 0.3, FMath::RoundToInt(70.f * Dt) + 1, 420.f, 0.35f);
		if (bBurr) Director->ShowMessage(TEXT("Kante entgratet."), 2.f);
		break;
	}
	case EFzbTool::Caliper:
		if (!bJustPressed) return;
		if (Plate && Fixture && Plate->GetAttachParentActor() == Fixture)
		{
			Director->ShowMessage(Fixture->MeasureAssembly(), 6.f);
			Director->NotifyAssemblyMeasured();
		}
		else if (Plate)
		{
			Director->ShowMessage(FString::Printf(TEXT("%s: %.1f × %.1f × %.1f mm"), *Plate->GetLabel(), Plate->GetLengthMm(),
												  Plate->GetWidthMm(), Plate->GetThicknessMm()).Replace(TEXT("."), TEXT(",")), 4.f);
		}
		break;
	case EFzbTool::FilletGauge:
		if (!bJustPressed) return;
		if (Fixture && bHit)
		{
			FString Text;
			Fixture->MeasureThroatAt(Hit.ImpactPoint, Text);
			Director->ShowMessage(Text, 6.f);
		}
		break;
	case EFzbTool::WireBrush:
		if (Fixture && bHit && Fixture->Brush(Hit.ImpactPoint, Dt))
		{
			Sparks->Emit(Hit.ImpactPoint, Hit.ImpactNormal, 1, 80.f, 0.8f);
			if (Fixture->IsSpatterRemoved() && bJustPressed) Director->ShowMessage(TEXT("Spritzer entfernt."), 2.f);
		}
		break;
	case EFzbTool::Torch:
		if (bJustPressed) Director->ShowMessage(TEXT("Am Schweißtisch [E] drücken, um mit dem Brenner zu arbeiten."));
		break;
	default:
		break;
	}
}

void AFzbCharacter::TickPosition(APlayerController* PC, float Dt)
{
	AFzbJobDirector* Director = GetDirector();
	AFzbWeldFixture* Fixture = Director->GetFixture();
	const bool bFine = PC->IsInputKeyDown(EKeys::LeftShift);
	const double K = bFine ? 0.25 : 1.0;
	// Pfeiltasten: Lage (mm/s) und Winkel (Grad/s), Z/X: Steg andruecken / anheben
	double DO = 0.0, DA = 0.0, DG = 0.0;
	if (PC->IsInputKeyDown(EKeys::Left)) DO -= 2.0 * K * Dt;
	if (PC->IsInputKeyDown(EKeys::Right)) DO += 2.0 * K * Dt;
	if (PC->IsInputKeyDown(EKeys::Up)) DA += 2.0 * K * Dt;
	if (PC->IsInputKeyDown(EKeys::Down)) DA -= 2.0 * K * Dt;
	if (PC->IsInputKeyDown(EKeys::Z)) DG -= 1.0 * K * Dt;
	if (PC->IsInputKeyDown(EKeys::X)) DG += 1.0 * K * Dt;
	if (DO != 0.0 || DA != 0.0 || DG != 0.0) Fixture->AdjustPosition(DO, DA, DG);

	if (PC->WasInputKeyJustPressed(EKeys::M) || (bPrimaryJustPressed && Tool == EFzbTool::Caliper))
	{
		if (bHasTools)
		{
			Director->ShowMessage(Fixture->MeasureAssembly(), 6.f);
			Director->NotifyAssemblyMeasured();
		}
		else
		{
			Director->ShowMessage(TEXT("Ohne Messwerkzeug kannst du nur schätzen. Werkzeuge liegen im Werkzeugwagen."));
		}
	}
	if (PC->WasInputKeyJustPressed(EKeys::Enter)) Director->ConfirmPosition(this);
	if (PC->WasInputKeyJustPressed(EKeys::E) || PC->WasInputKeyJustPressed(EKeys::Tab)) Director->LeaveFixture(this);
}

void AFzbCharacter::TickTorch(APlayerController* PC, float Dt)
{
	AFzbJobDirector* Director = GetDirector();
	AFzbWeldFixture* Fixture = Director->GetFixture();
	if (PC->WasInputKeyJustPressed(EKeys::H) || PC->WasInputKeyJustPressed(EKeys::Gamepad_FaceButton_Top))
	{
		if (bHasHelmet) bHelmetDown = !bHelmetDown;
	}
	if (PC->WasInputKeyJustPressed(EKeys::F1)) Director->ToggleHelp();
	float WorkAxis = 0.f, TravelAxis = 0.f;
	if (PC->IsInputKeyDown(EKeys::R)) WorkAxis += 1.f;
	if (PC->IsInputKeyDown(EKeys::F)) WorkAxis -= 1.f;
	if (PC->IsInputKeyDown(EKeys::T)) TravelAxis += 1.f;
	if (PC->IsInputKeyDown(EKeys::G)) TravelAxis -= 1.f;
	if (PC->IsInputKeyDown(EKeys::Gamepad_DPad_Up)) WorkAxis += 1.f;
	if (PC->IsInputKeyDown(EKeys::Gamepad_DPad_Down)) WorkAxis -= 1.f;
	if (PC->IsInputKeyDown(EKeys::Gamepad_DPad_Right)) TravelAxis += 1.f;
	if (PC->IsInputKeyDown(EKeys::Gamepad_DPad_Left)) TravelAxis -= 1.f;

	// Empfindlichkeit der Brennerfuehrung anpassen (Bild auf / Bild ab)
	if (PC->WasInputKeyJustPressed(EKeys::PageUp)) TorchSensitivity = FMath::Min(TorchSensitivity * 1.25f, 8.f);
	if (PC->WasInputKeyJustPressed(EKeys::PageDown)) TorchSensitivity = FMath::Max(TorchSensitivity / 1.25f, 0.1f);

	Fixture->TorchInput(LookInput * TorchSensitivity, WheelInput, WorkAxis, TravelAxis, bPrimaryHeld, IsHelmetDown(), bHasGloves, Dt);

	if (PC->WasInputKeyJustPressed(EKeys::Enter) && Fixture->IsTackPhase()) Director->FinishTacking(this);
	if (PC->WasInputKeyJustPressed(EKeys::E) || PC->WasInputKeyJustPressed(EKeys::Tab)) Director->LeaveFixture(this);
}

void AFzbCharacter::UpdateViewMode()
{
	FirstPersonCamera->SetActive(!bThirdPerson);
	ThirdPersonCamera->SetActive(bThirdPerson);
	for (UStaticMeshComponent* M : BodyMeshes)
	{
		if (M) M->SetOwnerNoSee(!bThirdPerson);
	}
	if (HelmetMesh) HelmetMesh->SetVisibility(bHasHelmet);
	if (HeldTool) HeldTool->SetVisibility(!bThirdPerson && Tool != EFzbTool::Hand);
}

void AFzbCharacter::UpdateHeldToolVisual()
{
	if (!HeldTool) return;
	FVector Size(18, 6, 6);
	FLinearColor Color = Col::Red;
	switch (Tool)
	{
	case EFzbTool::Grinder: Size = FVector(24, 8, 8); Color = FLinearColor(0.1f, 0.25f, 0.45f); break;
	case EFzbTool::Torch: Size = FVector(26, 3, 3); Color = FLinearColor(0.08f, 0.08f, 0.1f); break;
	case EFzbTool::Caliper: Size = FVector(20, 1, 4); Color = Col::BrightSteel; break;
	case EFzbTool::FilletGauge: Size = FVector(8, 0.5, 6); Color = Col::BrightSteel; break;
	case EFzbTool::WireBrush: Size = FVector(22, 4, 3); Color = Col::Wood; break;
	default: break;
	}
	HeldTool->SetRelativeScale3D(Size / 100.0);
	SetColor(HeldTool, Color);
	HeldTool->SetVisibility(!bThirdPerson && Tool != EFzbTool::Hand);
}

void AFzbCharacter::UpdateHelmetPostProcess()
{
	// Mit heruntergeklapptem Helm sieht man auch ohne Lichtbogen nur gedaempft (Schutzstufe ~4).
	for (UCameraComponent* Cam : {FirstPersonCamera.Get(), ThirdPersonCamera.Get()})
	{
		FPostProcessSettings& P = Cam->PostProcessSettings;
		const bool bDown = IsHelmetDown() && !bThirdPerson;
		P.bOverride_AutoExposureBias = true;
		P.AutoExposureBias = bDown ? -1.5f : 0.f;
		P.bOverride_VignetteIntensity = true;
		P.VignetteIntensity = bDown ? 1.1f : 0.4f;
		P.bOverride_SceneColorTint = true;
		P.SceneColorTint = bDown ? FLinearColor(0.55f, 0.85f, 0.45f) : FLinearColor::White;
	}
}
