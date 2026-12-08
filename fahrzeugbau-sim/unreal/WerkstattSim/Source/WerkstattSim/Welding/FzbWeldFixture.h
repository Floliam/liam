// Schweissplatz auf dem Schweisstisch: nimmt Grundblech und Steg auf, erlaubt das
// Ausrichten (Positionieren), das Heften und das Schweissen der Kehlnaht mit freier
// Brennerfuehrung. Die Naht wird ueber fzb::SeamRecorder aus dem Simulationskern
// aufgezeichnet und bewertet.
//
// Koordinaten (lokal, Ursprung = Tischoberflaeche):
//   X = entlang der Naht (0 .. Nahtlaenge), Y = quer (+Y Richtung Steg-Rueckseite),
//   Z = nach oben. Die Anrisslinie liegt bei Y = 0. Die Naht liegt auf der -Y-Seite des Stegs.
#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Actor.h"
#include "Core/FzbTypes.h"

#include "Fzb/DutyCycle.h"
#include "Fzb/WeldModel.h"

#include <vector>

#include "FzbWeldFixture.generated.h"

class AFzbPlate;
class UCameraComponent;
class UPointLightComponent;
class UInstancedStaticMeshComponent;
class UFzbSparksComponent;
class UFzbNoiseSynthComponent;

UENUM()
enum class EFzbFixtureMode : uint8
{
	Idle,
	Positioning,
	Torch
};

/** Live-Werte fuer HUD und Ausbilder-Hilfe. */
struct FFzbTorchLive
{
	double SMm = 0.0;
	double OffsetMm = 0.0;
	double CtwdMm = 12.0;
	double WorkDeg = 45.0;
	double TravelDeg = 10.0;
	double SpeedMmS = 0.0;
	double CurrentA = 0.0;
	double VoltageDevV = 0.0;
	bool bArc = false;
	bool bOverheated = false;
	float DutyLoad = 0.f;
};

struct FFzbTack
{
	double SMm = 0.0;
	double ArcTimeS = 0.0;
};

UCLASS()
class WERKSTATTSIM_API AFzbWeldFixture : public AActor
{
	GENERATED_BODY()

public:
	AFzbWeldFixture();
	virtual void BeginPlay() override;
	virtual void Tick(float DeltaSeconds) override;

	// --- Einrichtung -------------------------------------------------------
	void Configure(const FFzbJobData& Job);
	/** Legt die Bleche in die Vorrichtung. Steg mit absichtlich ungenauer Startlage. */
	void AttachPlates(AFzbPlate* InBase, AFzbPlate* InWeb);
	bool HasPlates() const { return Base != nullptr && Web != nullptr; }
	AFzbPlate* GetBasePlate() const { return Base; }
	AFzbPlate* GetWebPlate() const { return Web; }

	void SetDevice(const FFzbWelderData& Device, const fzb::MagSettings& Settings);
	bool HasDevice() const { return bHasDevice; }
	const FFzbWelderData& GetDevice() const { return DeviceData; }
	const fzb::MagSettings& GetSettings() const { return Settings; }
	double GetSetCurrentA() const;

	/** Luftzug am Arbeitsplatz 0..1 (vom Rolltor). */
	void SetDraft(float InDraft) { Draft = InDraft; }

	// --- Positionieren -----------------------------------------------------
	void SetMode(EFzbFixtureMode InMode);
	EFzbFixtureMode GetMode() const { return Mode; }
	bool IsLocked() const { return Tacks.Num() > 0; }
	void AdjustPosition(double DOffsetMm, double DAngleDeg, double DGapMm);
	/** Messschieber/Anschlagwinkel/Fuehlerlehre: Text mit gerundeten Messwerten. */
	FString MeasureAssembly() const;
	double GetOffsetMm() const { return OffsetMm; }
	double GetAngleDeg() const { return AngleDeg; }
	double GetGapMm() const { return GapMm; }

	// --- Brenner -----------------------------------------------------------
	/** bTackPhase: kurze Lichtboegen werden als Heftpunkte gewertet statt als Naht. */
	void SetTackPhase(bool bInTackPhase) { bTackPhase = bInTackPhase; }
	bool IsTackPhase() const { return bTackPhase; }

	/**
	 * Eingaben eines Frames im Brennermodus.
	 * MouseDelta: Maus (X = entlang der Naht, Y = quer). Wheel: Kontaktrohrabstand.
	 * WorkAxis/TravelAxis: -1..1 fuer Anstell- und Neigungswinkel. bTrigger: Brennertaster.
	 */
	void TorchInput(const FVector2D& MouseDelta, float Wheel, float WorkAxis, float TravelAxis, bool bTrigger,
					bool bHelmetDown, bool bGloves, float DeltaSeconds);

	const FFzbTorchLive& GetLive() const { return Live; }
	const TArray<FFzbTack>& GetTacks() const { return Tacks; }
	bool TackedBothEnds() const;

	// --- Ergebnis ----------------------------------------------------------
	bool HasSeam() const;
	/** Bewertet die Naht und zeigt sichtbare Unregelmaessigkeiten (Poren, Spritzer, Kerben, Krater). */
	void FinishSeam();
	bool IsSeamEvaluated() const { return bEvaluated; }
	const std::vector<fzb::SegmentResult>& GetSegments() const { return Segments; }
	double GetEndDwellS() const;
	double GetSeamLengthMm() const { return SeamLengthMm; }
	double GetTotalArcTimeS() const { return TotalArcTimeS; }

	/** Kehlnahtlehre an einem Weltpunkt. Liefert false, wenn dort keine Naht gemessen werden kann. */
	bool MeasureThroatAt(const FVector& WorldPoint, FString& OutText);
	int32 GetMeasurementCount() const { return MeasuredSegments.Num(); }

	/** Drahtbuerste an der Naht. Liefert true, solange gebuerstet wird. */
	bool Brush(const FVector& WorldPoint, float DeltaSeconds);
	bool IsSpatterRemoved() const { return bSpatterRemoved; }
	bool HasVisibleSpatter() const;

	// --- Arbeitssicherheit -------------------------------------------------
	double ArcWithoutHelmetS = 0.0;
	double ArcWithoutGlovesS = 0.0;

	/** Alles zuruecksetzen (neuer Versuch). Bleche werden vom Auftragsablauf zerstoert. */
	void ResetWork();

private:
	void UpdateWebTransform();
	void UpdateTorchVisual(bool bArc, float DeltaSeconds);
	void UpdatePostProcess(bool bHelmetDown, bool bArc, float DeltaSeconds);
	void AddBeadDeposit(double SMm, double EffOffsetMm, double VolumeMm3);
	void ClearMarkers();
	fzb::JointConditions JointAt(double SMm) const;
	FVector MmToLocal(double X, double Y, double Z) const { return FVector(X, Y, Z) * 0.1; }
	FVector RootLineMm(double SMm) const;

	UPROPERTY() TObjectPtr<USceneComponent> Root;
	UPROPERTY() TObjectPtr<UCameraComponent> Camera;
	UPROPERTY() TObjectPtr<USceneComponent> TorchRoot;
	UPROPERTY() TObjectPtr<UStaticMeshComponent> MoltenPool;
	UPROPERTY() TObjectPtr<UPointLightComponent> ArcLight;
	UPROPERTY() TObjectPtr<UInstancedStaticMeshComponent> BeadIsm;
	UPROPERTY() TObjectPtr<UInstancedStaticMeshComponent> PoreIsm;
	UPROPERTY() TObjectPtr<UInstancedStaticMeshComponent> SpatterIsm;
	UPROPERTY() TObjectPtr<UInstancedStaticMeshComponent> DefectIsm;
	UPROPERTY() TObjectPtr<UFzbSparksComponent> Sparks;
	UPROPERTY() TObjectPtr<UFzbNoiseSynthComponent> ArcSound;

	UPROPERTY() TObjectPtr<AFzbPlate> Base;
	UPROPERTY() TObjectPtr<AFzbPlate> Web;

	EFzbFixtureMode Mode = EFzbFixtureMode::Idle;
	bool bTackPhase = true;

	// Auftrag
	double SeamLengthMm = 200.0;
	double ThicknessMm = 5.0;
	double ScribeFromEdgeMm = 40.0;
	double NominalThroatMm = 3.0;

	// Lage des Stegs
	double OffsetMm = 0.0;
	double AngleDeg = 90.0;
	double GapMm = 0.0;

	// Geraet
	bool bHasDevice = false;
	FFzbWelderData DeviceData;
	fzb::MagSettings Settings;
	fzb::WireSpec Wire;
	TUniquePtr<fzb::DutyCycleTracker> Duty;

	// Brenner
	double TipS = 0.0, TipE = 0.0, Ctwd = 13.0, Work = 45.0, Travel = 10.0;
	double PrevS = 0.0;
	double SmoothSpeed = 0.0;
	float Draft = 0.f;
	float TimeAcc = 0.f;
	bool bPrevArc = false;
	double TackArcTime = 0.0;
	double TackStartS = 0.0;
	double StationaryArcTime = 0.0;
	float FlashTimer = 0.f;
	FFzbTorchLive Live;
	TArray<FFzbTack> Tacks;

	// Naht
	TUniquePtr<fzb::SeamRecorder> Recorder;
	std::vector<double> SegDraftT;
	std::vector<double> SegT;
	double EndDwellS = 0.0;
	double TotalArcTimeS = 0.0;
	std::vector<fzb::SegmentResult> Segments;
	bool bEvaluated = false;
	double BeadLastS = -1000.0;
	double BeadVolume = 0.0;
	int32 BeadInstance = -1;
	TSet<int32> MeasuredSegments;
	float BrushTime = 0.f;
	bool bSpatterRemoved = false;
};
