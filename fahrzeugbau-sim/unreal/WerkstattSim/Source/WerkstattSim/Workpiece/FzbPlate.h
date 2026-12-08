// Ein Blech (Flachstahl) als bearbeitbares Werkstueck.
// Lokales Koordinatensystem: Ursprung an einer Ecke der Unterseite,
// X = Laenge, Y = Breite, Z = Dicke (Oberseite bei Z = Dicke).
// Die Schweisszone liegt auf der Oberseite in einem Streifen der Breite ZoneWidthMm
// um ZoneCenterYMm. Ihre Sauberkeit wird in 10-mm-Zellen gefuehrt und durch
// Schleifen sichtbar veraendert (Walzhaut -> metallisch blank).
#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Actor.h"

#include "FzbPlate.generated.h"

UCLASS()
class WERKSTATTSIM_API AFzbPlate : public AActor
{
	GENERATED_BODY()

public:
	AFzbPlate();

	/** Muss direkt nach dem Spawnen aufgerufen werden. */
	void Init(const FString& InLabel, double InLengthMm, double InWidthMm, double InThicknessMm, double InZoneCenterYMm,
			  double InZoneWidthMm, bool bInScribeLine, double InScribeYMm, int32 Seed);

	/**
	 * Schleifen an einem Weltpunkt. Liefert true, wenn Material abgetragen wurde
	 * (Funken, Geraeusch). bRemovedBurr wird gesetzt, wenn dabei ein Grat entfernt wurde.
	 */
	bool Grind(const FVector& WorldPoint, float DeltaSeconds, bool& bRemovedBurr);

	double GetCleanlinessAtMm(double XMm) const;
	double GetMeanCleanliness() const;
	double GetMinCleanliness() const;
	bool IsDeburred() const { return !bBurr[0] && !bBurr[1]; }
	double GetMassKg() const { return LengthMm * WidthMm * ThicknessMm * 7.85e-6; }

	double GetLengthMm() const { return LengthMm; }
	double GetWidthMm() const { return WidthMm; }
	double GetThicknessMm() const { return ThicknessMm; }
	const FString& GetLabel() const { return Label; }

	/** Lokaler Punkt in mm -> Welt. */
	FVector LocalMmToWorld(const FVector& Mm) const;

private:
	void UpdateCellVisual(int32 Index);

	UPROPERTY() TObjectPtr<USceneComponent> Root;
	UPROPERTY() TObjectPtr<UStaticMeshComponent> Body;
	UPROPERTY() TArray<TObjectPtr<UStaticMeshComponent>> CellMeshes;
	UPROPERTY() TArray<TObjectPtr<UStaticMeshComponent>> BurrMeshes;

	FString Label;
	double LengthMm = 200.0, WidthMm = 80.0, ThicknessMm = 5.0;
	double ZoneCenterYMm = 40.0, ZoneWidthMm = 30.0;
	static constexpr double CellMm = 10.0;
	TArray<double> Cleanliness;
	bool bBurr[2] = {true, true};
	float BurrProgress[2] = {0.f, 0.f};
};
