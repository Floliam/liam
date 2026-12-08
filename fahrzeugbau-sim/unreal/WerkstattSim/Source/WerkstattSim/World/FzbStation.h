// Feste Station in der Werkstatt (Auftragstafel, Spind, Schweissgeraet, ...).
// Die Station selbst kennt nur ihre Art und ihren Namen; was beim Benutzen
// passiert, entscheidet der Auftragsablauf (AFzbJobDirector).
#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Actor.h"
#include "Core/FzbTypes.h"

#include "FzbStation.generated.h"

UCLASS()
class WERKSTATTSIM_API AFzbStation : public AActor
{
	GENERATED_BODY()

public:
	AFzbStation();
	virtual void Tick(float DeltaSeconds) override;

	UPROPERTY(VisibleAnywhere) EFzbStationKind Kind = EFzbStationKind::JobBoard;
	UPROPERTY(VisibleAnywhere) FText DisplayName;

	// --- nur Rolltor ---
	void SetupDoorPanel(UStaticMeshComponent* Panel, float FullHeightCm);
	void ToggleDoor() { bDoorOpen = !bDoorOpen; }
	bool IsDoorOpen() const { return bDoorOpen; }
	/** 0 = geschlossen, 1 = offen (Animation). */
	float GetDoorOpenAlpha() const { return DoorAlpha; }

private:
	UPROPERTY() TObjectPtr<USceneComponent> Root;
	UPROPERTY() TObjectPtr<UStaticMeshComponent> DoorPanel;
	float DoorHeight = 0.f;
	FVector DoorBaseScale = FVector::OneVector;
	FVector DoorBasePos = FVector::ZeroVector;
	bool bDoorOpen = true;
	float DoorAlpha = 1.f;
};
