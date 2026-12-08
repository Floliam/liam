// Datentypen fuer die datengetriebenen Inhalte (Content/Data/*.json).
// JSON wird mit FJsonObjectConverter eingelesen; Feldnamen sind
// gross-/kleinschreibungsunabhaengig. Spaeter koennen dieselben Strukturen
// als DataTable-Zeilen importiert werden (FTableRowBase).
#pragma once

#include "CoreMinimal.h"
#include "Engine/DataTable.h"

#include "FzbTypes.generated.h"

USTRUCT(BlueprintType)
struct FFzbWelderData : public FTableRowBase
{
	GENERATED_BODY()

	UPROPERTY(EditAnywhere, BlueprintReadOnly) FString Id;
	UPROPERTY(EditAnywhere, BlueprintReadOnly) FString Name;
	UPROPERTY(EditAnywhere, BlueprintReadOnly) FString Manufacturer;
	UPROPERTY(EditAnywhere, BlueprintReadOnly) FString Model;
	/** true nur, wenn die technischen Daten mit einer Herstellerquelle belegt sind. */
	UPROPERTY(EditAnywhere, BlueprintReadOnly) bool bRealProductVerified = false;
	UPROPERTY(EditAnywhere, BlueprintReadOnly) FString Source;
	UPROPERTY(EditAnywhere, BlueprintReadOnly) TArray<FString> Processes;
	UPROPERTY(EditAnywhere, BlueprintReadOnly) double MinCurrentA = 30.0;
	UPROPERTY(EditAnywhere, BlueprintReadOnly) double MaxCurrentA = 200.0;
	UPROPERTY(EditAnywhere, BlueprintReadOnly) double DutyCycleAtMaxPct = 35.0;
	UPROPERTY(EditAnywhere, BlueprintReadOnly) bool bSynergic = false;
	UPROPERTY(EditAnywhere, BlueprintReadOnly) double MinVoltageV = 14.0;
	UPROPERTY(EditAnywhere, BlueprintReadOnly) double MaxVoltageV = 30.0;
	/** 0 = stufenlos; sonst Stufenbreite eines stufengeschalteten Geraets. */
	UPROPERTY(EditAnywhere, BlueprintReadOnly) double VoltageStepV = 0.0;
	UPROPERTY(EditAnywhere, BlueprintReadOnly) double Efficiency = 0.85;
	UPROPERTY(EditAnywhere, BlueprintReadOnly) double PriceEur = 0.0;
	UPROPERTY(EditAnywhere, BlueprintReadOnly) double WeightKg = 0.0;
	UPROPERTY(EditAnywhere, BlueprintReadOnly) double MaintenanceHoursInterval = 0.0;
	UPROPERTY(EditAnywhere, BlueprintReadOnly) FString Description;
};

/** Spielinterne Werkzeugbewertung (0..10), aus den Geraetedaten berechnet – keine echte Produktbewertung. */
USTRUCT(BlueprintType)
struct FFzbToolRating
{
	GENERATED_BODY()

	UPROPERTY(BlueprintReadOnly) float Leistung = 0.f;
	UPROPERTY(BlueprintReadOnly) float Zuverlaessigkeit = 0.f;  // aus Einschaltdauer
	UPROPERTY(BlueprintReadOnly) float Bedienbarkeit = 0.f;     // Synergie, Stufen
	UPROPERTY(BlueprintReadOnly) float Wartung = 0.f;           // Wartungsintervall
	UPROPERTY(BlueprintReadOnly) float PreisLeistung = 0.f;
};

USTRUCT(BlueprintType)
struct FFzbMaterialData : public FTableRowBase
{
	GENERATED_BODY()

	UPROPERTY(EditAnywhere, BlueprintReadOnly) FString Id;
	UPROPERTY(EditAnywhere, BlueprintReadOnly) FString Name;
	UPROPERTY(EditAnywhere, BlueprintReadOnly) FString Grade;
	UPROPERTY(EditAnywhere, BlueprintReadOnly) double DensityKgPerM3 = 7850.0;
	UPROPERTY(EditAnywhere, BlueprintReadOnly) double PricePerKg = 0.0;
	UPROPERTY(EditAnywhere, BlueprintReadOnly) double PricePerLiter = 0.0;
	UPROPERTY(EditAnywhere, BlueprintReadOnly) FString Note;
};

USTRUCT(BlueprintType)
struct FFzbCompanyData : public FTableRowBase
{
	GENERATED_BODY()

	UPROPERTY(EditAnywhere, BlueprintReadOnly) FString Id;
	UPROPERTY(EditAnywhere, BlueprintReadOnly) FString Name;
	UPROPERTY(EditAnywhere, BlueprintReadOnly) FString LogoText;
	UPROPERTY(EditAnywhere, BlueprintReadOnly) FString Address;
	UPROPERTY(EditAnywhere, BlueprintReadOnly) FString Contact;
	UPROPERTY(EditAnywhere, BlueprintReadOnly) FString Phone;
	UPROPERTY(EditAnywhere, BlueprintReadOnly) FString Sector;
	UPROPERTY(EditAnywhere, BlueprintReadOnly) FString Description;
	UPROPERTY(EditAnywhere, BlueprintReadOnly) TArray<FString> PossibleJobs;
};

USTRUCT(BlueprintType)
struct FFzbJobData : public FTableRowBase
{
	GENERATED_BODY()

	UPROPERTY(EditAnywhere, BlueprintReadOnly) FString Id;
	UPROPERTY(EditAnywhere, BlueprintReadOnly) FString CompanyId;
	UPROPERTY(EditAnywhere, BlueprintReadOnly) FString CustomerName;
	UPROPERTY(EditAnywhere, BlueprintReadOnly) FString Title;
	UPROPERTY(EditAnywhere, BlueprintReadOnly) FString Description;
	UPROPERTY(EditAnywhere, BlueprintReadOnly) FString FaultDescription;
	UPROPERTY(EditAnywhere, BlueprintReadOnly) TArray<FString> Scope;
	UPROPERTY(EditAnywhere, BlueprintReadOnly) FString MaterialId;
	UPROPERTY(EditAnywhere, BlueprintReadOnly) double ThicknessMm = 5.0;
	UPROPERTY(EditAnywhere, BlueprintReadOnly) TArray<double> BasePlateMm;
	UPROPERTY(EditAnywhere, BlueprintReadOnly) TArray<double> WebPlateMm;
	UPROPERTY(EditAnywhere, BlueprintReadOnly) double ScribeLineFromEdgeMm = 40.0;
	UPROPERTY(EditAnywhere, BlueprintReadOnly) double SeamLengthMm = 200.0;
	UPROPERTY(EditAnywhere, BlueprintReadOnly) double NominalThroatMm = 3.0;
	UPROPERTY(EditAnywhere, BlueprintReadOnly) FString WeldPosition;
	UPROPERTY(EditAnywhere, BlueprintReadOnly) FString Process;
	UPROPERTY(EditAnywhere, BlueprintReadOnly) FString RequiredLevel = TEXT("C");
	UPROPERTY(EditAnywhere, BlueprintReadOnly) double AngleNominalDeg = 90.0;
	UPROPERTY(EditAnywhere, BlueprintReadOnly) double AngleTolDeg = 2.0;
	UPROPERTY(EditAnywhere, BlueprintReadOnly) double OffsetTolMm = 1.0;
	UPROPERTY(EditAnywhere, BlueprintReadOnly) double GapMaxMm = 1.0;
	UPROPERTY(EditAnywhere, BlueprintReadOnly) double EstimatedMinutes = 0.0;
	UPROPERTY(EditAnywhere, BlueprintReadOnly) int32 DeadlineDays = 0;
	UPROPERTY(EditAnywhere, BlueprintReadOnly) double BudgetEur = 0.0;
	UPROPERTY(EditAnywhere, BlueprintReadOnly) int32 Difficulty = 1;
	UPROPERTY(EditAnywhere, BlueprintReadOnly) FString Notes;
};

/** Werkzeuge in der Schnellauswahl (Tasten 1-6). */
UENUM(BlueprintType)
enum class EFzbTool : uint8
{
	Hand,
	Grinder,      // Winkelschleifer
	Torch,        // MAG-Schweissbrenner
	Caliper,      // Messschieber + Anschlagwinkel
	FilletGauge,  // Kehlnahtlehre
	WireBrush,    // Drahtbuerste
	Count UMETA(Hidden)
};

/** Feste Stationen in der Werkstatt. */
UENUM(BlueprintType)
enum class EFzbStationKind : uint8
{
	JobBoard,
	Locker,
	ToolTrolley,
	WelderCart,
	MaterialRack,
	WeldTable,
	MasterDesk,
	RollDoor
};

/** Arbeitsschritte des ersten Auftrags (empfohlene Reihenfolge). */
UENUM(BlueprintType)
enum class EFzbStep : uint8
{
	EnterWorkshop,
	ReadJob,
	PutOnPPE,
	TakeTools,
	SelectDevice,
	FetchMaterial,
	Prepare,
	Position,
	Tack,
	Weld,
	PostProcess,
	Inspect,
	Submit,
	Done
};
