#include "Jobs/FzbJobDirector.h"

#include "Core/FzbCompanySubsystem.h"
#include "Core/FzbDataSubsystem.h"
#include "Engine/GameInstance.h"
#include "Engine/World.h"
#include "Fzb/Evaluation.h"
#include "Fzb/WeldModel.h"
#include "GameFramework/PlayerController.h"
#include "Kismet/GameplayStatics.h"
#include "Player/FzbCharacter.h"
#include "Welding/FzbWeldFixture.h"
#include "Workpiece/FzbPlate.h"
#include "WerkstattSim.h"
#include "World/FzbStation.h"
#include "World/FzbWorkshopBuilder.h"

namespace
{
	FString U(const std::string& S) { return FString(UTF8_TO_TCHAR(S.c_str())); }

	FString Num(double V, int32 Decimals = 1)
	{
		FString S;
		switch (Decimals)
		{
		case 0: S = FString::Printf(TEXT("%.0f"), V); break;
		case 2: S = FString::Printf(TEXT("%.2f"), V); break;
		case 3: S = FString::Printf(TEXT("%.3f"), V); break;
		default: S = FString::Printf(TEXT("%.1f"), V); break;
		}
		return S.Replace(TEXT("."), TEXT(","));
	}

	fzb::QualityLevel ParseLevel(const FString& S)
	{
		if (S.Equals(TEXT("B"), ESearchCase::IgnoreCase)) return fzb::QualityLevel::B;
		if (S.Equals(TEXT("D"), ESearchCase::IgnoreCase)) return fzb::QualityLevel::D;
		return fzb::QualityLevel::C;
	}

	FFzbStepInfo MakeStep(EFzbStep Step, const TCHAR* Title, const TCHAR* Hint)
	{
		FFzbStepInfo I;
		I.Step = Step;
		I.Title = FText::FromString(Title);
		I.Hint = FText::FromString(Hint);
		return I;
	}
}

AFzbJobDirector::AFzbJobDirector()
{
	PrimaryActorTick.bCanEverTick = true;
	PrimaryActorTick.bTickEvenWhenPaused = true;  // Menues muessen auch im Pausezustand reagieren
}

void AFzbJobDirector::Setup(AFzbWorkshopBuilder* InBuilder)
{
	Builder = InBuilder;
	const UFzbDataSubsystem* Data = GetGameInstance() ? GetGameInstance()->GetSubsystem<UFzbDataSubsystem>() : nullptr;
	if (Data && Data->GetJobs().Num() > 0)
	{
		Job = Data->GetJobs()[0];
		if (const FFzbCompanyData* C = Data->FindCompany(Job.CompanyId)) Company = *C;
		Welders = Data->GetWelders();
	}
	else
	{
		UE_LOG(LogFzb, Error, TEXT("Keine Auftragsdaten geladen – Content/Data/jobs.json pruefen."));
	}
	if (AFzbWeldFixture* F = GetFixture()) F->Configure(Job);
	BuildSteps();
	ClampMenu();
}

void AFzbJobDirector::BeginPlay()
{
	Super::BeginPlay();
	ShowMessage(TEXT("Willkommen in deiner Werkstatt!"), 3.f);
	InitMenus();
}

AFzbWeldFixture* AFzbJobDirector::GetFixture() const
{
	return Builder ? Builder->GetFixture() : nullptr;
}

AFzbCharacter* AFzbJobDirector::GetPlayerChar() const
{
	return Cast<AFzbCharacter>(UGameplayStatics::GetPlayerPawn(this, 0));
}

void AFzbJobDirector::BuildSteps()
{
	Steps.Reset();
	Steps.Add(MakeStep(EFzbStep::EnterWorkshop, TEXT("Werkstatt betreten"), TEXT("Durch das offene Rolltor in die Halle gehen.")));
	Steps.Add(MakeStep(EFzbStep::ReadJob, TEXT("Auftrag und Zeichnung lesen"), TEXT("Auftragstafel rechts neben dem Tor [E] – oder jederzeit [Tab].")));
	Steps.Add(MakeStep(EFzbStep::PutOnPPE, TEXT("Schutzausrüstung anlegen"), TEXT("Spind links: Schweißhelm, Schweißerhandschuhe, Schutzbrille [E].")));
	Steps.Add(MakeStep(EFzbStep::TakeTools, TEXT("Werkzeug holen"), TEXT("Roter Werkzeugwagen [E]. Danach Werkzeugwahl mit [1]–[6].")));
	Steps.Add(MakeStep(EFzbStep::SelectDevice, TEXT("Schweißgerät wählen und einstellen"), TEXT("Blaues Gerät neben dem Schweißtisch [E].")));
	Steps.Add(MakeStep(EFzbStep::FetchMaterial, TEXT("Material holen"), TEXT("Materialregal hinten links [E]. Die Bleche liegen dann auf der Werkbank.")));
	Steps.Add(MakeStep(EFzbStep::Prepare, TEXT("Schweißzone blank schleifen, Kanten entgraten"), TEXT("Winkelschleifer [2], linke Maustaste halten. Dunkel = Walzhaut, hell = blank. Kanten = Grat.")));
	Steps.Add(MakeStep(EFzbStep::Position, TEXT("Steg positionieren und prüfen"), TEXT("Schweißtisch [E]. Pfeile: Lage/Winkel, Z/X: Spalt, Umschalt: fein, [M] messen, [Enter] übernehmen.")));
	Steps.Add(MakeStep(EFzbStep::Tack, TEXT("Heften (beide Enden)"), TEXT("Brenner [3], Schweißtisch [E], Helm runter [H]. Kurz an beiden Enden zünden, dann [Enter].")));
	Steps.Add(MakeStep(EFzbStep::Weld, TEXT("Kehlnaht a3 schweißen (200 mm)"), TEXT("Taster halten, Maus gleichmäßig nach rechts. Rad: Abstand, R/F: Anstellwinkel, T/G: Neigung. Am Ende kurz verweilen.")));
	Steps.Add(MakeStep(EFzbStep::PostProcess, TEXT("Nacharbeit: Spritzer entfernen"), TEXT("Drahtbürste [6] an der Naht, linke Maustaste halten.")));
	Steps.Add(MakeStep(EFzbStep::Inspect, TEXT("Sichtprüfung, a-Maß messen (3×)"), TEXT("Kehlnahtlehre [5] an mindestens drei Stellen an die Naht halten (Linksklick).")));
	Steps.Add(MakeStep(EFzbStep::Submit, TEXT("Prüfstück beim Meister abgeben"), TEXT("Meister Huber am Schreibtisch rechts [E].")));
}

bool AFzbJobDirector::IsStepDone(EFzbStep Step) const
{
	const FFzbStepInfo* I = Steps.FindByPredicate([&](const FFzbStepInfo& S) { return S.Step == Step; });
	return I && I->bDone;
}

void AFzbJobDirector::SetStepDone(EFzbStep Step)
{
	for (FFzbStepInfo& S : Steps)
	{
		if (S.Step == Step && !S.bDone)
		{
			S.bDone = true;
		}
	}
}

int32 AFzbJobDirector::GetCurrentStepIndex() const
{
	for (int32 i = 0; i < Steps.Num(); ++i)
	{
		if (!Steps[i].bDone) return i;
	}
	return Steps.Num();
}

void AFzbJobDirector::UpdateSteps()
{
	const AFzbCharacter* C = GetPlayerChar();
	const AFzbWeldFixture* F = GetFixture();
	if (C && AFzbWorkshopBuilder::IsInsideHall(C->GetActorLocation())) SetStepDone(EFzbStep::EnterWorkshop);
	if (bJobRead) SetStepDone(EFzbStep::ReadJob);
	if (C && C->HasHelmet() && C->HasGloves()) SetStepDone(EFzbStep::PutOnPPE);
	if (C && C->HasTools()) SetStepDone(EFzbStep::TakeTools);
	if (F && F->HasDevice()) SetStepDone(EFzbStep::SelectDevice);
	if (BasePlate) SetStepDone(EFzbStep::FetchMaterial);
	if (BasePlate && WebPlate && BasePlate->GetMeanCleanliness() >= 0.9 && WebPlate->GetMeanCleanliness() >= 0.9 &&
		BasePlate->IsDeburred() && WebPlate->IsDeburred())
	{
		SetStepDone(EFzbStep::Prepare);
	}
	if (bPositionConfirmed) SetStepDone(EFzbStep::Position);
	if (bTackingDone) SetStepDone(EFzbStep::Tack);
	if (bSeamDone) SetStepDone(EFzbStep::Weld);
	if (bSeamDone && F && (F->IsSpatterRemoved() || !F->HasVisibleSpatter())) SetStepDone(EFzbStep::PostProcess);
	if (F && F->GetMeasurementCount() >= 3) SetStepDone(EFzbStep::Inspect);
	if (bHasReport) SetStepDone(EFzbStep::Submit);
}

void AFzbJobDirector::Tick(float DeltaSeconds)
{
	Super::Tick(DeltaSeconds);
	MessageTime = FMath::Max(0.f, MessageTime - DeltaSeconds);
	UpdateSteps();
	// Offenes Fenster (z. B. Einfuehrung beim Start) bindet die Eingabe
	if (Panel != EFzbPanel::None)
	{
		AFzbCharacter* C = GetPlayerChar();
		if (C && C->GetControlMode() != EFzbControlMode::Panel) C->SetControlMode(EFzbControlMode::Panel);
	}
	TickMenus();
	// Zugluft durch das offene Rolltor erreicht den Schweissplatz
	if (Builder)
	{
		const AFzbStation* Door = Builder->GetStation(EFzbStationKind::RollDoor);
		if (AFzbWeldFixture* F = GetFixture())
		{
			F->SetDraft(Door ? Door->GetDoorOpenAlpha() * 0.6f : 0.f);
		}
	}
}

void AFzbJobDirector::ShowMessage(const FString& Text, float Seconds)
{
	Message = Text;
	MessageTime = Seconds;
}

FText AFzbJobDirector::GetPromptFor(AActor* Actor) const
{
	const AFzbStation* S = Cast<AFzbStation>(Actor);
	if (!S) return FText::GetEmpty();
	FString Action;
	switch (S->Kind)
	{
	case EFzbStationKind::JobBoard: Action = TEXT("Auftrag lesen"); break;
	case EFzbStationKind::Locker: Action = TEXT("Schutzausrüstung nehmen"); break;
	case EFzbStationKind::ToolTrolley: Action = TEXT("Werkzeug nehmen"); break;
	case EFzbStationKind::WelderCart: Action = TEXT("Gerät wählen / einstellen"); break;
	case EFzbStationKind::MaterialRack: Action = BasePlate ? TEXT("(Material bereits geholt)") : TEXT("Material holen"); break;
	case EFzbStationKind::WeldTable:
		if (!BasePlate) Action = TEXT("(erst Material holen)");
		else if (!bPositionConfirmed) Action = TEXT("Bleche auflegen und ausrichten");
		else Action = TEXT("Mit dem Brenner arbeiten");
		break;
	case EFzbStationKind::MasterDesk: Action = bHasReport ? TEXT("Prüfbericht ansehen") : TEXT("Prüfstück abgeben"); break;
	case EFzbStationKind::RollDoor: Action = S->IsDoorOpen() ? TEXT("Rolltor schließen") : TEXT("Rolltor öffnen"); break;
	}
	return FText::FromString(FString::Printf(TEXT("[E] %s – %s"), *S->DisplayName.ToString(), *Action));
}

void AFzbJobDirector::OpenPanel(EFzbPanel InPanel, AFzbCharacter* Char)
{
	if (Char && Char->GetControlMode() != EFzbControlMode::Panel) ModeBeforePanel = Char->GetControlMode();
	Panel = InPanel;
	if (Char) Char->SetControlMode(EFzbControlMode::Panel);
}

void AFzbJobDirector::ClosePanel()
{
	if (Panel == EFzbPanel::JobSheet) bJobRead = true;
	Panel = EFzbPanel::None;
	// Zurueck in den Modus vor dem Fenster (z. B. Positionieren nach dem Pausemenue)
	if (AFzbCharacter* C = GetPlayerChar()) C->SetControlMode(ModeBeforePanel);
	ModeBeforePanel = EFzbControlMode::Walk;
}

void AFzbJobDirector::ToggleJobSheet(AFzbCharacter* Char)
{
	if (Panel == EFzbPanel::JobSheet) ClosePanel();
	else
	{
		if (StartTime < 0.0) StartTime = GetWorld()->GetTimeSeconds();
		OpenPanel(EFzbPanel::JobSheet, Char);
	}
}

void AFzbJobDirector::Interact(AActor* Actor, AFzbCharacter* Char)
{
	AFzbStation* S = Cast<AFzbStation>(Actor);
	AFzbWeldFixture* F = GetFixture();
	if (!S || !Char || !F) return;

	switch (S->Kind)
	{
	case EFzbStationKind::JobBoard:
		ToggleJobSheet(Char);
		break;

	case EFzbStationKind::Locker:
		if (Char->HasHelmet())
		{
			ShowMessage(TEXT("Du trägst die Schutzausrüstung bereits. [H] klappt den Schweißhelm herunter/hoch."));
		}
		else
		{
			Char->GivePPE();
			ShowMessage(TEXT("Angelegt: Automatik-Schweißhelm, Schweißerhandschuhe, Schutzbrille. [H] klappt den Helm herunter."), 6.f);
		}
		break;

	case EFzbStationKind::ToolTrolley:
		Char->GiveTools();
		ShowMessage(TEXT("Werkzeug: [2] Winkelschleifer  [3] MAG-Brenner  [4] Messschieber/Winkel  [5] Kehlnahtlehre  [6] Drahtbürste  [1] Hand"), 7.f);
		break;

	case EFzbStationKind::WelderCart:
		OpenPanel(EFzbPanel::Device, Char);
		break;

	case EFzbStationKind::MaterialRack:
		if (BasePlate)
		{
			ShowMessage(TEXT("Das Material für diesen Auftrag liegt schon auf der Werkbank."));
		}
		else
		{
			if (StartTime < 0.0) StartTime = GetWorld()->GetTimeSeconds();
			SpawnMaterial();
			ShowMessage(TEXT("Zwei Zuschnitte S235JR (200×80×5 und 200×60×5 mm) liegen auf der Werkbank. Walzhaut und Schnittgrat sind noch drauf."), 6.f);
		}
		break;

	case EFzbStationKind::WeldTable:
		if (!BasePlate)
		{
			ShowMessage(TEXT("Erst das Material aus dem Regal holen."));
			break;
		}
		if (BasePlate->GetAttachParentActor() != F)
		{
			if (!IsStepDone(EFzbStep::Prepare))
			{
				ShowMessage(TEXT("Hinweis: Die Schweißzone ist noch nicht ganz blank bzw. entgratet. Das kann Poren und Bindefehler geben."), 6.f);
			}
			F->AttachPlates(BasePlate, WebPlate);
		}
		if (!bPositionConfirmed)
		{
			EnterFixture(Char, false);
			break;
		}
		if (Char->GetTool() != EFzbTool::Torch)
		{
			ShowMessage(TEXT("Zum Heften und Schweißen den MAG-Brenner wählen [3]."));
			break;
		}
		if (!F->HasDevice())
		{
			ShowMessage(TEXT("Das Schweißgerät ist noch nicht eingestellt (blaues Gerät neben dem Tisch)."));
			break;
		}
		if (bHasReport)
		{
			ShowMessage(TEXT("Das Prüfstück ist bereits abgegeben. Neuer Versuch: Prüfbericht beim Meister, Taste [N]."));
			break;
		}
		EnterFixture(Char, true);
		break;

	case EFzbStationKind::MasterDesk:
		if (bHasReport)
		{
			OpenPanel(EFzbPanel::Report, Char);
		}
		else if (!F->HasSeam() || !bSeamDone)
		{
			ShowMessage(TEXT("Meister Huber: „Zeig mir erst ein fertig geschweißtes Prüfstück.“"));
		}
		else if (F->GetMeasurementCount() < 3)
		{
			ShowMessage(TEXT("Meister Huber: „Hast du die Naht selbst kontrolliert? Miss das a-Maß an mindestens drei Stellen – Kehlnahtlehre, Taste [5].“"), 6.f);
		}
		else
		{
			BuildReport(Char);
			OpenPanel(EFzbPanel::Report, Char);
		}
		break;

	case EFzbStationKind::RollDoor:
		S->ToggleDoor();
		ShowMessage(S->IsDoorOpen() ? TEXT("Rolltor fährt hoch. Zugluft am Schweißplatz!") : TEXT("Rolltor fährt herunter."));
		break;
	}
}

void AFzbJobDirector::EnterFixture(AFzbCharacter* Char, bool bTorch)
{
	AFzbWeldFixture* F = GetFixture();
	APlayerController* PC = Cast<APlayerController>(Char->GetController());
	if (!F || !PC) return;
	if (bTorch)
	{
		F->SetTackPhase(!bTackingDone);
		F->SetMode(EFzbFixtureMode::Torch);
		Char->SetControlMode(EFzbControlMode::Torch);
		ShowMessage(bTackingDone
						? TEXT("Schweißen: Taster (Linksklick) halten und den Brenner gleichmäßig nach rechts führen. [E] beendet.")
						: TEXT("Heften: an beiden Enden je ca. 0,5–1 s zünden. [Enter] wenn fertig, [E] verlässt den Platz."),
					6.f);
	}
	else
	{
		F->SetMode(EFzbFixtureMode::Positioning);
		Char->SetControlMode(EFzbControlMode::Position);
		ShowMessage(TEXT("Steg ausrichten: Pfeiltasten (Lage/Winkel), Z/X (Spalt), Umschalt = fein, [M] messen, [Enter] übernehmen."), 7.f);
	}
	PC->SetViewTargetWithBlend(F, 0.5f);
}

void AFzbJobDirector::LeaveFixture(AFzbCharacter* Char)
{
	AFzbWeldFixture* F = GetFixture();
	APlayerController* PC = Char ? Cast<APlayerController>(Char->GetController()) : nullptr;
	if (!F || !PC) return;
	const bool bWasWelding = F->GetMode() == EFzbFixtureMode::Torch && !F->IsTackPhase();
	F->SetMode(EFzbFixtureMode::Idle);
	Char->SetControlMode(EFzbControlMode::Walk);
	PC->SetViewTargetWithBlend(Char, 0.4f);
	if (bWasWelding && F->HasSeam())
	{
		F->FinishSeam();
		bSeamDone = true;
		ShowMessage(TEXT("Naht fertig. Jetzt Nacharbeit (Drahtbürste [6]) und Sichtprüfung mit der Kehlnahtlehre [5]."), 6.f);
	}
}

void AFzbJobDirector::ConfirmPosition(AFzbCharacter* Char)
{
	bPositionConfirmed = true;
	ShowMessage(bAssemblyMeasured ? TEXT("Lage übernommen. Jetzt heften: Brenner [3] wählen und am Schweißtisch [E].")
								  : TEXT("Lage ungeprüft übernommen – Abweichungen zeigen sich spätestens bei der Abnahme. Jetzt heften."),
				6.f);
	LeaveFixture(Char);
}

void AFzbJobDirector::FinishTacking(AFzbCharacter* Char)
{
	AFzbWeldFixture* F = GetFixture();
	if (!F) return;
	bTackingDone = true;
	F->SetTackPhase(false);
	const int32 N = F->GetTacks().Num();
	if (N == 0)
	{
		ShowMessage(TEXT("Ohne Heftung: Der Steg kann sich beim Schweißen verziehen und der Spalt öffnet sich."), 6.f);
	}
	else if (!F->TackedBothEnds())
	{
		ShowMessage(FString::Printf(TEXT("%d Heftpunkt(e), aber nicht an beiden Enden – das Bauteil kann sich verziehen."), N), 6.f);
	}
	else
	{
		ShowMessage(FString::Printf(TEXT("%d Heftpunkte gesetzt. Jetzt die Kehlnaht von links nach rechts schweißen."), N), 6.f);
	}
}

void AFzbJobDirector::SpawnMaterial()
{
	if (!Builder) return;
	const FVector Top = Builder->GetPrepBenchTop();
	FActorSpawnParameters P;
	P.SpawnCollisionHandlingOverride = ESpawnActorCollisionHandlingMethod::AlwaysSpawn;
	const double L = Job.SeamLengthMm;
	const double BaseW = Job.BasePlateMm.Num() > 1 ? Job.BasePlateMm[1] : 80.0;
	const double WebW = Job.WebPlateMm.Num() > 1 ? Job.WebPlateMm[1] : 60.0;
	BasePlate = GetWorld()->SpawnActor<AFzbPlate>(AFzbPlate::StaticClass(), Top + FVector(-32.0, -10.0, 0.0), FRotator::ZeroRotator, P);
	WebPlate = GetWorld()->SpawnActor<AFzbPlate>(AFzbPlate::StaticClass(), Top + FVector(-6.0, -10.0, 0.0), FRotator::ZeroRotator, P);
	const int32 Seed = static_cast<int32>(FPlatformTime::Cycles() & 0xFFFF);
	BasePlate->Init(TEXT("Grundblech"), L, BaseW, Job.ThicknessMm, Job.ScribeLineFromEdgeMm, 30.0, true, Job.ScribeLineFromEdgeMm, Seed);
	WebPlate->Init(TEXT("Steg"), L, WebW, Job.ThicknessMm, 10.0, 20.0, false, 0.0, Seed + 7);

	double SteelPrice = 1.6;
	if (const UFzbDataSubsystem* Data = GetGameInstance()->GetSubsystem<UFzbDataSubsystem>())
	{
		if (const FFzbMaterialData* M = Data->FindMaterial(Job.MaterialId)) SteelPrice = M->PricePerKg;
	}
	MaterialCostEur = (BasePlate->GetMassKg() + WebPlate->GetMassKg()) * SteelPrice;
}

// --- Geraetemenue -----------------------------------------------------------

bool AFzbJobDirector::IsWelderOwned(int32 Index) const
{
	const UFzbCompanySubsystem* Co = GetGameInstance()->GetSubsystem<UFzbCompanySubsystem>();
	return Welders.IsValidIndex(Index) && Co && Co->OwnsWelder(Welders[Index].Id);
}

double AFzbJobDirector::GetMenuCurrent() const
{
	return fzb::synergicCurrentA(MenuWireFeed);
}

double AFzbJobDirector::GetMenuVoltage() const
{
	if (!Welders.IsValidIndex(DeviceIndex)) return 0.0;
	const FFzbWelderData& W = Welders[DeviceIndex];
	double U;
	if (W.bSynergic) U = fzb::idealVoltageV(GetMenuCurrent()) + MenuVoltageCorr;
	else U = W.MinVoltageV + MenuVoltageStep * W.VoltageStepV;
	return FMath::Clamp(U, W.MinVoltageV, W.MaxVoltageV);
}

void AFzbJobDirector::ClampMenu()
{
	DeviceIndex = Welders.Num() > 0 ? FMath::Clamp(DeviceIndex, 0, Welders.Num() - 1) : 0;
	MenuWireFeed = FMath::Clamp(MenuWireFeed, 1.5, 15.0);
	MenuGasFlow = FMath::Clamp(MenuGasFlow, 0.0, 30.0);
	MenuVoltageCorr = FMath::Clamp(MenuVoltageCorr, -5.0, 5.0);
	if (Welders.IsValidIndex(DeviceIndex))
	{
		const FFzbWelderData& W = Welders[DeviceIndex];
		while (MenuWireFeed > 1.5 && fzb::synergicCurrentA(MenuWireFeed) > W.MaxCurrentA) MenuWireFeed -= 0.1;
		while (MenuWireFeed < 15.0 && fzb::synergicCurrentA(MenuWireFeed) < W.MinCurrentA) MenuWireFeed += 0.1;
		const int32 NumSteps = W.VoltageStepV > 0.0 ? FMath::FloorToInt((W.MaxVoltageV - W.MinVoltageV) / W.VoltageStepV) : 0;
		MenuVoltageStep = FMath::Clamp(MenuVoltageStep, 0, NumSteps);
	}
}

void AFzbJobDirector::ApplyDeviceMenu()
{
	AFzbWeldFixture* F = GetFixture();
	if (!F || !Welders.IsValidIndex(DeviceIndex)) return;
	fzb::MagSettings S;
	S.wireFeedMPerMin = MenuWireFeed;
	S.voltageV = GetMenuVoltage();
	S.gasFlowLPerMin = MenuGasFlow;
	F->SetDevice(Welders[DeviceIndex], S);
	ShowMessage(FString::Printf(TEXT("%s eingestellt: %s m/min, %s A, %s V, Gas %s l/min"), *Welders[DeviceIndex].Name,
								*Num(MenuWireFeed), *Num(GetMenuCurrent(), 0), *Num(GetMenuVoltage()), *Num(MenuGasFlow, 0)),
				5.f);
}

void AFzbJobDirector::HandlePanelInput(APlayerController* PC)
{
	if (IsMenuPanel())
	{
		HandleMenuInput(PC);
		return;
	}
	auto Pressed = [PC](const FKey& K) { return PC->WasInputKeyJustPressed(K); };
	const bool bBack = Pressed(EKeys::Escape) || Pressed(EKeys::Tab) || Pressed(EKeys::BackSpace) || Pressed(EKeys::E) || Pressed(EKeys::Gamepad_FaceButton_Right);
	const bool bOk = Pressed(EKeys::Enter) || Pressed(EKeys::Gamepad_FaceButton_Bottom);

	switch (Panel)
	{
	case EFzbPanel::Intro:
	case EFzbPanel::JobSheet:
		if (bOk || bBack) ClosePanel();
		break;

	case EFzbPanel::Device:
	{
		const double Big = PC->IsInputKeyDown(EKeys::LeftShift) ? 5.0 : 1.0;
		if (Pressed(EKeys::Up) || Pressed(EKeys::Gamepad_DPad_Up)) DeviceIndex--;
		if (Pressed(EKeys::Down) || Pressed(EKeys::Gamepad_DPad_Down)) DeviceIndex++;
		if (Pressed(EKeys::Left) || Pressed(EKeys::Gamepad_DPad_Left)) MenuWireFeed -= 0.1 * Big;
		if (Pressed(EKeys::Right) || Pressed(EKeys::Gamepad_DPad_Right)) MenuWireFeed += 0.1 * Big;
		if (Pressed(EKeys::Z)) { MenuVoltageCorr -= 0.1 * Big; MenuVoltageStep--; }
		if (Pressed(EKeys::X)) { MenuVoltageCorr += 0.1 * Big; MenuVoltageStep++; }
		if (Pressed(EKeys::C)) MenuGasFlow -= 1.0;
		if (Pressed(EKeys::V)) MenuGasFlow += 1.0;
		ClampMenu();
		if (bOk && Welders.IsValidIndex(DeviceIndex))
		{
			if (IsWelderOwned(DeviceIndex))
			{
				ApplyDeviceMenu();
				ClosePanel();
			}
			else
			{
				UFzbCompanySubsystem* Co = GetGameInstance()->GetSubsystem<UFzbCompanySubsystem>();
				const FFzbWelderData& W = Welders[DeviceIndex];
				if (Co && Co->BuyWelder(W.Id, W.PriceEur))
				{
					ShowMessage(FString::Printf(TEXT("%s gekauft für %s €."), *W.Name, *Num(W.PriceEur, 0)));
				}
				else
				{
					ShowMessage(TEXT("Nicht genug Geld auf dem Firmenkonto."));
				}
			}
		}
		else if (bBack)
		{
			ClosePanel();
		}
		break;
	}

	case EFzbPanel::Report:
		if (Pressed(EKeys::N) || (bOk && !Report.bAccepted))
		{
			StartNewAttempt();
			ClosePanel();
		}
		else if (bOk || bBack)
		{
			ClosePanel();
		}
		break;

	default:
		break;
	}
}

// --- Abnahme -----------------------------------------------------------------

void AFzbJobDirector::BuildReport(AFzbCharacter* Char)
{
	AFzbWeldFixture* F = GetFixture();
	if (!F || !BasePlate || !WebPlate) return;
	if (!F->IsSeamEvaluated()) F->FinishSeam();

	fzb::JobContext Ctx;
	Ctx.requirement.nominalThroatMm = Job.NominalThroatMm;
	Ctx.requirement.seamLengthMm = Job.SeamLengthMm;
	Ctx.requirement.thicknessMm = Job.ThicknessMm;
	Ctx.requirement.requiredLevel = ParseLevel(Job.RequiredLevel);
	Ctx.tolerance.angleNominalDeg = Job.AngleNominalDeg;
	Ctx.tolerance.angleTolDeg = Job.AngleTolDeg;
	Ctx.tolerance.offsetTolMm = Job.OffsetTolMm;
	Ctx.tolerance.gapMaxMm = Job.GapMaxMm;
	Ctx.budget = Job.BudgetEur;

	const fzb::WeldAssessment Weld = fzb::assessWeld(F->GetSegments(), Ctx.requirement, F->GetEndDwellS(), F->IsSpatterRemoved());

	fzb::AssemblySetup AsmSetup;
	AsmSetup.webOffsetMm = F->GetOffsetMm();
	AsmSetup.setAngleDeg = F->GetAngleDeg();
	AsmSetup.gapMm = F->GetGapMm();
	AsmSetup.tackCount = F->GetTacks().Num();
	AsmSetup.tackedBothEnds = F->TackedBothEnds();

	fzb::PreparationState Prep;
	Prep.meanCleanliness = 0.5 * (BasePlate->GetMeanCleanliness() + WebPlate->GetMeanCleanliness());
	Prep.minCleanliness = FMath::Min(BasePlate->GetMinCleanliness(), WebPlate->GetMinCleanliness());
	Prep.edgesDeburred = BasePlate->IsDeburred() && WebPlate->IsDeburred();

	fzb::SafetyLog Safety;
	Safety.arcTimeWithoutHelmetS = F->ArcWithoutHelmetS;
	Safety.arcTimeWithoutGlovesS = F->ArcWithoutGlovesS;
	Safety.grindingWithoutGlassesS = Char ? Char->GetGrindWithoutGlassesS() : 0.0;

	// Kosten (Preise: Content/Data/materials.json, Spielwerte)
	fzb::CostRates Rates;
	if (const UFzbDataSubsystem* Data = GetGameInstance()->GetSubsystem<UFzbDataSubsystem>())
	{
		if (const FFzbMaterialData* M = Data->FindMaterial(Job.MaterialId)) Rates.steelPerKg = M->PricePerKg;
		if (const FFzbMaterialData* M = Data->FindMaterial(TEXT("MAT_WIRE_G3SI1_10"))) Rates.wirePerKg = M->PricePerKg;
		if (const FFzbMaterialData* M = Data->FindMaterial(TEXT("MAT_GAS_M21"))) Rates.gasPerL = M->PricePerLiter;
	}
	fzb::CostInput CI;
	CI.plateMassKg = BasePlate->GetMassKg() + WebPlate->GetMassKg();
	CI.arcTimeS = F->GetTotalArcTimeS();
	CI.wireFeedMPerMin = F->GetSettings().wireFeedMPerMin;
	CI.wireDiameterMm = 1.0;
	CI.gasFlowLPerMin = F->GetSettings().gasFlowLPerMin;
	CI.gasPreflowPostflowS = 1.5 * (F->GetTacks().Num() + 2);
	CI.voltageV = F->GetSettings().voltageV;
	CI.currentA = F->GetSetCurrentA();
	CI.deviceEfficiency = F->GetDevice().Efficiency;
	CI.discWear = Char ? Char->GetGrindSeconds() / 150.0 : 0.0;
	CI.laborMinutes = GetElapsedGameMinutes();
	const fzb::CostResult Costs = fzb::computeCosts(CI, Rates);

	const fzb::JobReport R = fzb::buildJobReport(Ctx, Weld, AsmSetup, Prep, Safety, Costs);

	// --- Darstellung ---
	Report = FFzbReportView();
	Report.Verdict = U(fzb::verdictName(R.verdict));
	Report.Level = U(fzb::qualityLevelName(Weld.level));
	Report.RequiredLevel = Job.RequiredLevel;
	Report.OverallScore = R.overallScore;
	Report.WeldScore = Weld.score;
	Report.AssemblyScore = R.assembly.score;
	Report.PrepScore = R.preparationScore;
	Report.SafetyScore = R.safetyScore;
	Report.EconomyScore = R.economyScore;
	Report.Payment = R.payment;
	Report.CostTotal = Costs.total;
	Report.CostDirect = Costs.total - Costs.labor;
	Report.Profit = R.profit;
	Report.ReputationDelta = R.reputationDelta;
	Report.bAccepted = R.verdict == fzb::Verdict::Accepted;

	auto& M = Report.Measurements;
	M.Add(FString::Printf(TEXT("Nahtlänge geschweißt: %s %%"), *Num(Weld.coverage * 100.0, 0)));
	M.Add(FString::Printf(TEXT("a-Maß min / Mittel / max: %s / %s / %s mm (Soll a%s)"), *Num(Weld.minThroatMm), *Num(Weld.meanThroatMm),
						  *Num(Weld.maxThroatMm), *Num(Job.NominalThroatMm, 0)));
	M.Add(FString::Printf(TEXT("Wärmeeinbringung im Mittel: %s kJ/mm (EN 1011-1, k = 0,8)"), *Num(Weld.meanHeatInputKJPerMm, 2)));
	M.Add(FString::Printf(TEXT("Größte Einbrandkerbe: %s mm   Poren: %d Abschnitte   Bindefehler: %d Abschnitte"), *Num(Weld.maxUndercutMm, 2),
						  Weld.poreSegments, Weld.lackOfFusionSegments));
	M.Add(FString::Printf(TEXT("Winkel nach dem Schweißen: %s° (Verzug %s°)   Lage Steg: %s mm   Spalt: %s mm"), *Num(R.assembly.finalAngleDeg),
						  *Num(R.assembly.distortionDeg), *Num(AsmSetup.webOffsetMm), *Num(AsmSetup.gapMm)));
	M.Add(FString::Printf(TEXT("Heftpunkte: %d%s   Sauberkeit Schweißzone: %s %%   Lichtbogenzeit: %s s"), AsmSetup.tackCount,
						  AsmSetup.tackedBothEnds ? TEXT(" (beide Enden)") : TEXT(""), *Num(Prep.meanCleanliness * 100.0, 0), *Num(CI.arcTimeS, 0)));
	if (Weld.lackOfFusionSegments > 0)
	{
		M.Add(TEXT("Bindefehler sind von außen oft nicht sichtbar – der Meister hat einen Makroschliff angefertigt."));
	}

	auto AddFinding = [this](const fzb::Finding& Fd)
	{
		FString Where;
		if (Fd.s0Mm >= 0.0) Where = FString::Printf(TEXT(" (bei %s–%s mm)"), *Num(Fd.s0Mm, 0), *Num(Fd.s1Mm, 0));
		const FString Lvl = Fd.cosmetic ? FString(TEXT("Hinweis")) : FString::Printf(TEXT("Gruppe %s"), *U(fzb::qualityLevelName(Fd.level)));
		Report.Findings.Add(FString::Printf(TEXT("[%s] %s%s – %s"), *Lvl, *U(Fd.title), *Where, *U(Fd.detail)));
		if (!Fd.hint.empty()) Report.Findings.Add(FString::Printf(TEXT("      Tipp: %s"), *U(Fd.hint)));
	};
	for (const fzb::Finding& Fd : Weld.findings) AddFinding(Fd);
	for (const fzb::Finding& Fd : R.assembly.findings) AddFinding(Fd);
	for (const fzb::Finding& Fd : R.otherFindings) AddFinding(Fd);
	if (Report.Findings.Num() == 0) Report.Findings.Add(TEXT("Keine Beanstandungen."));

	auto& CL = Report.CostLines;
	CL.Add(FString::Printf(TEXT("Material S235JR (%s kg)                %s €"), *Num(CI.plateMassKg, 2), *Num(Costs.material, 2)));
	CL.Add(FString::Printf(TEXT("Schweißdraht (%s kg)                   %s €"), *Num(Costs.wireKg, 3), *Num(Costs.wire, 2)));
	CL.Add(FString::Printf(TEXT("Schutzgas M21 (%s l)                   %s €"), *Num(Costs.gasL, 1), *Num(Costs.gas, 2)));
	CL.Add(FString::Printf(TEXT("Strom (%s kWh)                         %s €"), *Num(Costs.energyKWh, 3), *Num(Costs.energy, 2)));
	CL.Add(FString::Printf(TEXT("Schleifscheibe (Verschleiß)            %s €"), *Num(Costs.consumables, 2)));
	CL.Add(FString::Printf(TEXT("Arbeitszeit (%s min × %s €/h)          %s €"), *Num(CI.laborMinutes, 0), *Num(Rates.laborPerHour, 0), *Num(Costs.labor, 2)));
	CL.Add(FString::Printf(TEXT("Selbstkosten gesamt                    %s €"), *Num(Costs.total, 2)));
	CL.Add(FString::Printf(TEXT("Erlös (Budget %s €)                    %s €"), *Num(Job.BudgetEur, 0), *Num(R.payment, 2)));
	CL.Add(FString::Printf(TEXT("Ergebnis des Auftrags                  %s €"), *Num(R.profit, 2)));

	bHasReport = true;
	ReportTime = GetWorld()->GetTimeSeconds();

	// Buchung: Erloes minus direkte Kosten aufs Firmenkonto (die eigene Arbeitszeit
	// ist kalkulatorisch und wird nicht ausgezahlt).
	if (UFzbCompanySubsystem* Co = GetGameInstance()->GetSubsystem<UFzbCompanySubsystem>())
	{
		Co->BookJob(Job.Id, R.payment, Report.CostDirect, R.reputationDelta, R.overallScore, Report.bAccepted,
					FString::Printf(TEXT("%s: %s, Gruppe %s, %s Punkte"), *Job.Id, *Report.Verdict, *Report.Level, *Num(R.overallScore, 0)));
	}
	UE_LOG(LogFzb, Log, TEXT("Pruefbericht %s: %s, Gruppe %s, %.1f Punkte"), *Job.Id, *Report.Verdict, *Report.Level, R.overallScore);
}

void AFzbJobDirector::StartNewAttempt()
{
	AFzbWeldFixture* F = GetFixture();
	if (F)
	{
		F->SetMode(EFzbFixtureMode::Idle);
		F->ResetWork();
	}
	if (BasePlate) BasePlate->Destroy();
	if (WebPlate) WebPlate->Destroy();
	BasePlate = nullptr;
	WebPlate = nullptr;
	bAssemblyMeasured = false;
	bPositionConfirmed = false;
	bTackingDone = false;
	bSeamDone = false;
	bHasReport = false;
	StartTime = GetWorld()->GetTimeSeconds();
	if (AFzbCharacter* C = GetPlayerChar()) C->ResetSafetyCounters();
	for (FFzbStepInfo& S : Steps)
	{
		if (static_cast<uint8>(S.Step) >= static_cast<uint8>(EFzbStep::FetchMaterial)) S.bDone = false;
	}
	ShowMessage(TEXT("Neuer Versuch: neues Material aus dem Regal holen."), 5.f);
}

// --- Zeit und Firma ------------------------------------------------------------

double AFzbJobDirector::GetElapsedGameMinutes() const
{
	if (StartTime < 0.0 || !GetWorld()) return 0.0;
	const double End = bHasReport ? ReportTime : GetWorld()->GetTimeSeconds();
	return (End - StartTime) * 6.0 / 60.0;  // 1 s Echtzeit = 6 s Spielzeit
}

FString AFzbJobDirector::GetClockText() const
{
	const double GameSeconds = 7.0 * 3600.0 + (GetWorld() ? GetWorld()->GetTimeSeconds() : 0.0) * 6.0;
	const int32 Total = static_cast<int32>(GameSeconds) % (24 * 3600);
	return FString::Printf(TEXT("%02d:%02d"), Total / 3600, (Total / 60) % 60);
}

double AFzbJobDirector::GetMoney() const
{
	const UFzbCompanySubsystem* Co = GetGameInstance() ? GetGameInstance()->GetSubsystem<UFzbCompanySubsystem>() : nullptr;
	return Co ? Co->GetMoney() : 0.0;
}

int32 AFzbJobDirector::GetReputation() const
{
	const UFzbCompanySubsystem* Co = GetGameInstance() ? GetGameInstance()->GetSubsystem<UFzbCompanySubsystem>() : nullptr;
	return Co ? Co->GetReputation() : 0;
}
