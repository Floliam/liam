// Spielfigur des Fahrzeugbauers: Ego- und Verfolgerperspektive, Werkzeuge,
// persoenliche Schutzausruestung. Bewegung und Blick laufen ueber Enhanced Input
// (Tastatur/Maus und Controller); die Aktionen werden im Code angelegt, damit
// Phase 1 ohne Input-Assets auskommt.
#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Character.h"
#include "Core/FzbTypes.h"
#include "InputActionValue.h"

#include "FzbCharacter.generated.h"

class UCameraComponent;
class USpringArmComponent;
class UInputAction;
class UInputMappingContext;
class UStaticMeshComponent;
class UFzbSparksComponent;
class UFzbNoiseSynthComponent;
class AFzbJobDirector;

UENUM(BlueprintType)
enum class EFzbControlMode : uint8
{
	Walk,      // frei bewegen, Werkzeuge benutzen
	Panel,     // Menue/Zeichnung/Bericht offen
	Position,  // Steg auf dem Schweisstisch ausrichten
	Torch      // Schweissbrenner fuehren
};

UCLASS()
class WERKSTATTSIM_API AFzbCharacter : public ACharacter
{
	GENERATED_BODY()

public:
	AFzbCharacter();
	virtual void BeginPlay() override;
	virtual void Tick(float DeltaSeconds) override;
	virtual void SetupPlayerInputComponent(UInputComponent* PlayerInputComponent) override;
	virtual void PawnClientRestart() override;

	// --- Zustand fuer HUD und Auftragsablauf --------------------------------
	EFzbControlMode GetControlMode() const { return Mode; }
	void SetControlMode(EFzbControlMode NewMode);
	EFzbTool GetTool() const { return Tool; }
	bool HasTools() const { return bHasTools; }
	bool HasHelmet() const { return bHasHelmet; }
	bool IsHelmetDown() const { return bHasHelmet && bHelmetDown; }
	bool HasGloves() const { return bHasGloves; }
	bool HasGlasses() const { return bHasGlasses; }
	bool IsThirdPerson() const { return bThirdPerson; }
	AActor* GetFocusActor() const { return FocusActor.Get(); }
	double GetGrindSeconds() const { return GrindSeconds; }
	double GetGrindWithoutGlassesS() const { return GrindWithoutGlassesS; }

	void GivePPE();
	void GiveTools();
	void ResetSafetyCounters() { GrindWithoutGlassesS = 0.0; GrindSeconds = 0.0; }

	static FText ToolName(EFzbTool InTool);
	float GetTorchSensitivity() const { return TorchSensitivity; }
	float GetLookSensitivity() const { return LookSensitivity; }
	void SetLookSensitivity(float V) { LookSensitivity = V; }
	void SetTorchSensitivity(float V) { TorchSensitivity = V; }

private:
	void CreateInput();
	void OnMove(const FInputActionValue& Value);
	void OnLook(const FInputActionValue& Value);
	void OnLookPad(const FInputActionValue& Value);
	void OnWheel(const FInputActionValue& Value);
	void OnPrimaryStarted(const FInputActionValue& Value);
	void OnPrimaryCompleted(const FInputActionValue& Value);

	void TickWalk(APlayerController* PC, float Dt);
	void TickPosition(APlayerController* PC, float Dt);
	void TickTorch(APlayerController* PC, float Dt);
	void UseToolHeld(float Dt, bool bJustPressed);
	void UpdateFocus();
	void UpdateViewMode();
	void UpdateHeldToolVisual();
	void UpdateHelmetPostProcess();
	bool TraceTool(FHitResult& Hit, double Range) const;
	AFzbJobDirector* GetDirector() const;

	UPROPERTY() TObjectPtr<UCameraComponent> FirstPersonCamera;
	UPROPERTY() TObjectPtr<USpringArmComponent> SpringArm;
	UPROPERTY() TObjectPtr<UCameraComponent> ThirdPersonCamera;
	UPROPERTY() TObjectPtr<UStaticMeshComponent> HeldTool;
	UPROPERTY() TObjectPtr<UStaticMeshComponent> HelmetMesh;
	UPROPERTY() TArray<TObjectPtr<UStaticMeshComponent>> BodyMeshes;
	UPROPERTY() TObjectPtr<UFzbSparksComponent> Sparks;
	UPROPERTY() TObjectPtr<UFzbNoiseSynthComponent> GrinderSound;

	UPROPERTY() TObjectPtr<UInputMappingContext> MappingContext;
	UPROPERTY() TObjectPtr<UInputAction> MoveAction;
	UPROPERTY() TObjectPtr<UInputAction> LookAction;
	UPROPERTY() TObjectPtr<UInputAction> LookPadAction;
	UPROPERTY() TObjectPtr<UInputAction> WheelAction;
	UPROPERTY() TObjectPtr<UInputAction> PrimaryAction;

	EFzbControlMode Mode = EFzbControlMode::Walk;
	EFzbTool Tool = EFzbTool::Hand;
	bool bHasTools = false;
	bool bHasHelmet = false;
	bool bHelmetDown = false;
	bool bHasGloves = false;
	bool bHasGlasses = false;
	bool bThirdPerson = false;
	bool bPrimaryHeld = false;
	bool bPrimaryJustPressed = false;

	FVector2D MoveInput = FVector2D::ZeroVector;
	FVector2D LookInput = FVector2D::ZeroVector;
	float WheelInput = 0.f;
	/** Grad je Maus-Einheit (Enhanced Input liefert skalierte Mausdeltas). */
	float LookSensitivity = 2.0f;
	/** Faktor fuer die Brennerfuehrung (mm je Maus-Einheit im Fixture). */
	float TorchSensitivity = 1.0f;

	TWeakObjectPtr<AActor> FocusActor;
	double GrindSeconds = 0.0;
	double GrindWithoutGlassesS = 0.0;
};
