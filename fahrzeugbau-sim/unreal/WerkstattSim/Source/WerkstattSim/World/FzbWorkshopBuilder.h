// Baut den ersten spielbaren Abschnitt zur Laufzeit: Firmengelaende, kleine
// Fahrzeugbauhalle mit Rolltor, Einrichtung, Stationen und Beleuchtung.
#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Actor.h"
#include "Core/FzbTypes.h"

#include "FzbWorkshopBuilder.generated.h"

class AFzbStation;
class AFzbWeldFixture;

UCLASS()
class WERKSTATTSIM_API AFzbWorkshopBuilder : public AActor
{
	GENERATED_BODY()

public:
	AFzbWorkshopBuilder();

	void Build();

	AFzbStation* GetStation(EFzbStationKind Kind) const;
	AFzbWeldFixture* GetFixture() const { return Fixture; }

	/** Ablageplatz fuer Werkstuecke auf der Werkbank (Weltkoordinaten, Oberkante). */
	FVector GetPrepBenchTop() const { return PrepBenchTop; }
	FVector GetPlayerStartLocation() const { return FVector(-700.0, 0.0, 100.0); }

	/** Liegt ein Punkt in der Halle (fuer "Werkstatt betreten")? */
	static bool IsInsideHall(const FVector& P);

	static constexpr double HallLength = 2000.0;
	static constexpr double HallHalfWidth = 700.0;
	static constexpr double HallHeight = 600.0;

private:
	void BuildEnvironment();
	void BuildHall();
	void BuildYard();
	void BuildFurniture();
	AFzbStation* SpawnStation(EFzbStationKind Kind, const FText& Name, const FVector& Location, const FRotator& Rot = FRotator::ZeroRotator);

	UPROPERTY() TObjectPtr<USceneComponent> Root;
	UPROPERTY() TMap<EFzbStationKind, TObjectPtr<AFzbStation>> Stations;
	UPROPERTY() TObjectPtr<AFzbWeldFixture> Fixture;
	FVector PrepBenchTop = FVector::ZeroVector;
};
