#include "Welding/FzbWeldFixture.h"

#include "Audio/FzbNoiseSynth.h"
#include "Camera/CameraComponent.h"
#include "Components/InstancedStaticMeshComponent.h"
#include "Components/PointLightComponent.h"
#include "Components/StaticMeshComponent.h"
#include "Effects/FzbSparks.h"
#include "Math/RandomStream.h"
#include "Workpiece/FzbPlate.h"
#include "World/FzbShapes.h"

using namespace FzbShapes;

namespace
{
	constexpr double InvSqrt2 = 0.70710678118654752;
	const FVector2D Bisector(-InvSqrt2, InvSqrt2);  // (Y, Z): weg vom Steg, nach oben
	const FVector2D Perp(InvSqrt2, InvSqrt2);       // (Y, Z): Richtung Stegflaeche

	UInstancedStaticMeshComponent* MakeIsm(AActor* Owner, USceneComponent* Parent, const FLinearColor& Color)
	{
		UInstancedStaticMeshComponent* I = NewObject<UInstancedStaticMeshComponent>(Owner);
		I->SetStaticMesh(Sphere());
		I->SetMobility(EComponentMobility::Movable);
		I->SetCollisionEnabled(ECollisionEnabled::NoCollision);
		I->SetupAttachment(Parent);
		I->RegisterComponent();
		Owner->AddInstanceComponent(I);
		SetColor(I, Color);
		return I;
	}
}

AFzbWeldFixture::AFzbWeldFixture()
{
	PrimaryActorTick.bCanEverTick = true;
	Root = CreateDefaultSubobject<USceneComponent>(TEXT("Root"));
	Root->SetMobility(EComponentMobility::Movable);
	RootComponent = Root;

	Camera = CreateDefaultSubobject<UCameraComponent>(TEXT("Schweissansicht"));
	Camera->SetupAttachment(Root);
	Camera->SetFieldOfView(55.f);

	TorchRoot = CreateDefaultSubobject<USceneComponent>(TEXT("Brenner"));
	TorchRoot->SetupAttachment(Root);

	ArcLight = CreateDefaultSubobject<UPointLightComponent>(TEXT("Lichtbogen"));
	ArcLight->SetupAttachment(Root);
	ArcLight->SetMobility(EComponentMobility::Movable);
	ArcLight->IntensityUnits = ELightUnits::Candelas;
	ArcLight->Intensity = 0.f;
	ArcLight->AttenuationRadius = 600.f;
	ArcLight->SetLightColor(FLinearColor(0.75f, 0.85f, 1.0f));

	Sparks = CreateDefaultSubobject<UFzbSparksComponent>(TEXT("Funken"));
	Sparks->SetupAttachment(Root);

	ArcSound = CreateDefaultSubobject<UFzbNoiseSynthComponent>(TEXT("Lichtbogengeraeusch"));
	ArcSound->SetupAttachment(Root);
}

void AFzbWeldFixture::BeginPlay()
{
	Super::BeginPlay();
	if (!Recorder) ResetWork();  // falls kein Auftrag konfiguriert wurde

	// Brenner: Gasduese, Schwanenhals, Griff (lokale Achse +Z zeigt vom Draht weg zum Griff)
	Add(this, TorchRoot, Cylinder(), FVector(0, 0, 3.5), FVector(1.6, 1.6, 5.0), FLinearColor(0.6f, 0.45f, 0.2f), FRotator::ZeroRotator, false);
	Add(this, TorchRoot, Cylinder(), FVector(0, 0, 8.0), FVector(1.2, 1.2, 4.5), Col::DarkSteel, FRotator::ZeroRotator, false);
	Add(this, TorchRoot, Cylinder(), FVector(0, 0, 14.0), FVector(2.6, 2.6, 9.0), FLinearColor(0.08f, 0.08f, 0.1f), FRotator::ZeroRotator, false);
	Add(this, TorchRoot, Cylinder(), FVector(0, 0, 0.6), FVector(0.1, 0.1, 1.2), Col::BrightSteel, FRotator::ZeroRotator, false);  // Draht
	TorchRoot->SetVisibility(false, true);

	MoltenPool = Add(this, Root, Sphere(), FVector::ZeroVector, FVector(0.5, 0.5, 0.35), FLinearColor(1.0f, 0.55f, 0.1f), FRotator::ZeroRotator, false);
	MoltenPool->SetVisibility(false);
	MoltenPool->SetCastShadow(false);

	BeadIsm = MakeIsm(this, Root, FLinearColor(0.33f, 0.31f, 0.30f));
	PoreIsm = MakeIsm(this, Root, FLinearColor(0.01f, 0.01f, 0.01f));
	SpatterIsm = MakeIsm(this, Root, FLinearColor(0.22f, 0.21f, 0.2f));
	DefectIsm = MakeIsm(this, Root, FLinearColor(0.02f, 0.02f, 0.025f));
	DefectIsm->SetStaticMesh(Cube());

	ArcSound->SetVoice(EFzbSynthVoice::Arc);
	ArcSound->SetLevel(0.f);
	ArcSound->Start();
}

void AFzbWeldFixture::Configure(const FFzbJobData& Job)
{
	SeamLengthMm = Job.SeamLengthMm;
	ThicknessMm = Job.ThicknessMm;
	ScribeFromEdgeMm = Job.ScribeLineFromEdgeMm;
	NominalThroatMm = Job.NominalThroatMm;
	ResetWork();
	// Schweissansicht: schraeg von vorne auf die Nahtwurzel
	const FVector Target = MmToLocal(SeamLengthMm * 0.5, -3.0, 4.0);
	const FVector CamPos = MmToLocal(SeamLengthMm * 0.5, -230.0, 150.0);
	Camera->SetRelativeLocation(CamPos);
	Camera->SetRelativeRotation(FRotationMatrix::MakeFromX(Target - CamPos).Rotator());
}

void AFzbWeldFixture::ResetWork()
{
	Recorder = MakeUnique<fzb::SeamRecorder>(SeamLengthMm);
	SegDraftT.assign(static_cast<size_t>(Recorder->segmentCount()), 0.0);
	SegT.assign(static_cast<size_t>(Recorder->segmentCount()), 0.0);
	Segments.clear();
	bEvaluated = false;
	Tacks.Reset();
	MeasuredSegments.Reset();
	BrushTime = 0.f;
	bSpatterRemoved = false;
	EndDwellS = 0.0;
	TotalArcTimeS = 0.0;
	ArcWithoutHelmetS = 0.0;
	ArcWithoutGlovesS = 0.0;
	BeadLastS = -1000.0;
	BeadInstance = -1;
	TipS = 0.0;
	TipE = 0.0;
	Ctwd = 13.0;
	Work = 45.0;
	Travel = 10.0;
	bTackPhase = true;
	Base = nullptr;
	Web = nullptr;
	Mode = EFzbFixtureMode::Idle;
	if (BeadIsm) BeadIsm->ClearInstances();
	ClearMarkers();
}

void AFzbWeldFixture::AttachPlates(AFzbPlate* InBase, AFzbPlate* InWeb)
{
	Base = InBase;
	Web = InWeb;
	if (!Base || !Web) return;
	// Absichtlich ungenaue Startlage: der Spieler muss ausrichten und pruefen.
	FRandomStream Rng(static_cast<int32>(FPlatformTime::Cycles() & 0x7FFFFFFF));
	OffsetMm = (Rng.FRand() > 0.5f ? 1.0 : -1.0) * Rng.FRandRange(1.8f, 3.2f);
	AngleDeg = 90.0 + (Rng.FRand() > 0.5f ? 1.0 : -1.0) * Rng.FRandRange(2.5f, 4.5f);
	GapMm = Rng.FRandRange(1.2f, 2.0f);

	Base->AttachToActor(this, FAttachmentTransformRules::KeepWorldTransform);
	Base->SetActorRelativeLocation(MmToLocal(0.0, -ScribeFromEdgeMm, 0.0));
	Base->SetActorRelativeRotation(FRotator::ZeroRotator);
	Web->AttachToActor(this, FAttachmentTransformRules::KeepWorldTransform);
	UpdateWebTransform();
}

void AFzbWeldFixture::SetDevice(const FFzbWelderData& Device, const fzb::MagSettings& InSettings)
{
	DeviceData = Device;
	Settings = InSettings;
	bHasDevice = true;
	Duty = MakeUnique<fzb::DutyCycleTracker>(Device.MaxCurrentA, Device.DutyCycleAtMaxPct);
}

double AFzbWeldFixture::GetSetCurrentA() const
{
	return bHasDevice ? fzb::synergicCurrentA(Settings.wireFeedMPerMin) : 0.0;
}

void AFzbWeldFixture::SetMode(EFzbFixtureMode InMode)
{
	Mode = InMode;
	const bool bTorch = Mode == EFzbFixtureMode::Torch;
	TorchRoot->SetVisibility(bTorch, true);
	if (bTorch)
	{
		PrevS = TipS;
		bPrevArc = false;
	}
	else
	{
		ArcLight->SetIntensity(0.f);
		MoltenPool->SetVisibility(false);
		ArcSound->SetLevel(0.f);
	}
}

void AFzbWeldFixture::AdjustPosition(double DOffsetMm, double DAngleDeg, double DGapMm)
{
	if (IsLocked() || !HasPlates()) return;
	OffsetMm = FMath::Clamp(OffsetMm + DOffsetMm, -10.0, 10.0);
	AngleDeg = FMath::Clamp(AngleDeg + DAngleDeg, 80.0, 100.0);
	GapMm = FMath::Clamp(GapMm + DGapMm, 0.0, 4.0);
	UpdateWebTransform();
}

FString AFzbWeldFixture::MeasureAssembly() const
{
	if (!HasPlates()) return TEXT("Keine Bleche auf dem Tisch.");
	// Messschieber 0,1 mm, Winkelmesser 0,5 Grad, Fuehlerlehre 0,1 mm
	const double O = FMath::RoundToDouble(OffsetMm * 10.0) / 10.0;
	const double A = FMath::RoundToDouble(AngleDeg * 2.0) / 2.0;
	const double G = FMath::RoundToDouble(GapMm * 10.0) / 10.0;
	return FString::Printf(TEXT("Anrisslinie bis Stegmitte: %+.1f mm   |   Winkel: %.1f°   |   Spalt: %.1f mm"), O, A, G)
		.Replace(TEXT("."), TEXT(","));
}

void AFzbWeldFixture::UpdateWebTransform()
{
	if (!Web) return;
	const double T = ThicknessMm;
	const double Theta = FMath::DegreesToRadians(AngleDeg);
	const FVector Up(0.0, -FMath::Cos(Theta), FMath::Sin(Theta));  // Steg-Hochrichtung (lokal Y des Blechs)
	const FMatrix M = FRotationMatrix::MakeFromXY(FVector::XAxisVector, Up);
	const FVector N = M.GetUnitAxis(EAxis::Z);  // Normale der Schweissseite (lokal Z des Blechs)
	const FVector FaceBottomMm(0.0, OffsetMm - T * 0.5, T + GapMm);
	const FVector OriginMm = FaceBottomMm - N * T;
	Web->SetActorRelativeLocation(OriginMm * 0.1);
	Web->SetActorRelativeRotation(M.Rotator());
}

FVector AFzbWeldFixture::RootLineMm(double SMm) const
{
	return FVector(SMm, OffsetMm - ThicknessMm * 0.5, ThicknessMm);
}

fzb::JointConditions AFzbWeldFixture::JointAt(double SMm) const
{
	fzb::JointConditions J;
	J.thicknessMm = ThicknessMm;
	if (Base && Web)
	{
		J.cleanliness = 0.5 * (Base->GetCleanlinessAtMm(SMm) + Web->GetCleanlinessAtMm(SMm));
	}
	// Spalt: ohne Heftung oeffnet sich der Spalt beim Schweissen
	double Gap = GapMm;
	const bool bStart = Tacks.ContainsByPredicate([&](const FFzbTack& T) { return T.SMm < 30.0; });
	const bool bEnd = Tacks.ContainsByPredicate([&](const FFzbTack& T) { return T.SMm > SeamLengthMm - 30.0; });
	if (!bStart && !bEnd) Gap += 1.2 * SMm / SeamLengthMm;
	else if (!bEnd) Gap += 0.6 * SMm / SeamLengthMm;
	else if (!bStart) Gap += 0.6 * (SeamLengthMm - SMm) / SeamLengthMm;
	J.gapMm = Gap;
	// Luftzug je Segment (zeitgewichtet waehrend der Lichtbogen dort brannte)
	const int32 I = FMath::Clamp(static_cast<int32>(SMm / Recorder->segmentLengthMm()), 0, Recorder->segmentCount() - 1);
	J.draft = SegT[static_cast<size_t>(I)] > 0.0 ? SegDraftT[static_cast<size_t>(I)] / SegT[static_cast<size_t>(I)] : 0.0;
	return J;
}

bool AFzbWeldFixture::TackedBothEnds() const
{
	const bool bStart = Tacks.ContainsByPredicate([&](const FFzbTack& T) { return T.SMm < 30.0; });
	const bool bEnd = Tacks.ContainsByPredicate([&](const FFzbTack& T) { return T.SMm > SeamLengthMm - 30.0; });
	return bStart && bEnd;
}

bool AFzbWeldFixture::HasSeam() const
{
	return Recorder && Recorder->totalArcTimeS() > 0.5;
}

double AFzbWeldFixture::GetEndDwellS() const { return EndDwellS; }

void AFzbWeldFixture::TorchInput(const FVector2D& MouseDelta, float Wheel, float WorkAxis, float TravelAxis, bool bTrigger,
								 bool bHelmetDown, bool bGloves, float Dt)
{
	if (Mode != EFzbFixtureMode::Torch || Dt <= 0.f) return;
	TimeAcc += Dt;

	// Handfuehrung des Spielers
	TipS = FMath::Clamp(TipS + MouseDelta.X * 0.6, -20.0, SeamLengthMm + 20.0);
	TipE = FMath::Clamp(TipE + MouseDelta.Y * 0.15, -8.0, 8.0);
	Ctwd = FMath::Clamp(Ctwd - Wheel * 1.0, 5.0, 35.0);
	Work = FMath::Clamp(Work + WorkAxis * 25.0 * Dt, 10.0, 80.0);
	Travel = FMath::Clamp(Travel + TravelAxis * 25.0 * Dt, -40.0, 40.0);

	// Unruhige Hand: Zittern quer zur Naht, langsames Abdriften von Abstand und Winkeln
	const double Tremor = 0.35 * FMath::PerlinNoise1D(TimeAcc * 1.7f) + 0.12 * FMath::Sin(TimeAcc * 9.1f);
	Ctwd = FMath::Clamp(Ctwd + 3.0 * FMath::PerlinNoise1D(TimeAcc * 0.37f + 10.f) * Dt, 5.0, 35.0);
	Work = FMath::Clamp(Work + 5.0 * FMath::PerlinNoise1D(TimeAcc * 0.23f + 20.f) * Dt, 10.0, 80.0);
	Travel = FMath::Clamp(Travel + 5.0 * FMath::PerlinNoise1D(TimeAcc * 0.29f + 30.f) * Dt, -40.0, 40.0);
	const double EffE = TipE + Tremor;

	// Geschwindigkeit
	const double V = (TipS - PrevS) / Dt;
	PrevS = TipS;
	SmoothSpeed = FMath::Lerp(SmoothSpeed, V, 0.12);

	// Lichtbogen zuenden?
	const bool bOverheated = Duty && Duty->overheated();
	const bool bInRange = TipS >= -3.0 && TipS <= SeamLengthMm + 3.0 && FMath::Abs(EffE) < 10.0 && Ctwd <= 30.0;
	const bool bArc = bTrigger && bHasDevice && HasPlates() && !bOverheated && bInRange;

	const double ISet = GetSetCurrentA();
	const double IEff = ISet * fzb::ctwdCurrentFactor(Ctwd);
	const double DevV = Settings.voltageV - fzb::idealVoltageV(IEff);
	if (Duty) Duty->advance(Dt, bArc, IEff);

	if (bArc)
	{
		TotalArcTimeS += Dt;
		if (!bHelmetDown)
		{
			ArcWithoutHelmetS += Dt;
			FlashTimer = 1.5f;  // geblendet
		}
		if (!bGloves) ArcWithoutGlovesS += Dt;

		if (bTackPhase)
		{
			if (!bPrevArc)
			{
				TackArcTime = 0.0;
				TackStartS = TipS;
			}
			TackArcTime += Dt;
		}
		else
		{
			fzb::TorchSample S;
			S.sMm = TipS;
			S.lateralOffsetMm = EffE;
			S.ctwdMm = Ctwd;
			S.workAngleDeg = Work;
			S.travelAngleDeg = Travel;
			S.dtS = Dt;
			Recorder->addSample(S);
			if (TipS >= 0.0 && TipS < SeamLengthMm)
			{
				const size_t I = static_cast<size_t>(FMath::Min(static_cast<int32>(TipS / Recorder->segmentLengthMm()), Recorder->segmentCount() - 1));
				SegT[I] += Dt;
				SegDraftT[I] += Draft * Dt;
			}
			bEvaluated = false;
			// Endkrater: Verweilzeit des Lichtbogens am Nahtende
			if (FMath::Abs(V) < 1.0) StationaryArcTime += Dt;
			else StationaryArcTime = 0.0;
			// Sichtbare Raupe
			const double WireArea = UE_PI * Wire.diameterMm * Wire.diameterMm / 4.0;
			const double Vol = Wire.depositEfficiency * WireArea * Settings.wireFeedMPerMin * 1000.0 / 60.0 * Dt;
			AddBeadDeposit(TipS, EffE, Vol);
		}
		// Funken und Spritzer abhaengig von der Lichtbogenlaenge
		const fzb::JointConditions J = JointAt(FMath::Clamp(TipS, 0.0, SeamLengthMm - 0.01));
		const double SpatterNow = FMath::Clamp(0.12 * FMath::Abs(DevV) + 0.03 * FMath::Max(0.0, Ctwd - 15.0) + 0.2 * (1.0 - J.cleanliness), 0.0, 1.0);
		const int32 Count = FMath::RoundToInt((0.4 + SpatterNow * 6.0) * Dt * 60.0 * FMath::FRandRange(0.3f, 1.4f));
		const FVector Tip = GetActorTransform().TransformPosition(MmToLocal(TipS, RootLineMm(TipS).Y, ThicknessMm) + FVector(0, -0.15, 0.15));
		Sparks->Emit(Tip, GetActorUpVector() * 0.6 - GetActorRightVector(), Count, 250.f, 0.9f);
	}
	else if (bPrevArc)
	{
		// Brennertaster losgelassen
		if (bTackPhase && TackArcTime >= 0.25)
		{
			FFzbTack T;
			T.SMm = TackStartS;
			T.ArcTimeS = TackArcTime;
			Tacks.Add(T);
			// Heftpunkt sichtbar machen
			const FVector R = RootLineMm(TackStartS);
			const FVector C = MmToLocal(TackStartS, R.Y + Bisector.X * 1.6, R.Z + Bisector.Y * 1.6);
			BeadIsm->AddInstance(FTransform(FQuat::Identity, C, FVector(0.006, 0.0045, 0.0045)));
		}
		if (!bTackPhase && TipS >= SeamLengthMm - 6.0)
		{
			EndDwellS = StationaryArcTime;
		}
		StationaryArcTime = 0.0;
	}
	bPrevArc = bArc;

	Live.SMm = TipS;
	Live.OffsetMm = EffE;
	Live.CtwdMm = Ctwd;
	Live.WorkDeg = Work;
	Live.TravelDeg = Travel;
	Live.SpeedMmS = SmoothSpeed;
	Live.CurrentA = IEff;
	Live.VoltageDevV = DevV;
	Live.bArc = bArc;
	Live.bOverheated = bOverheated;
	Live.DutyLoad = Duty ? static_cast<float>(Duty->load()) : 0.f;

	ArcSound->SetLevel(bArc ? 0.9f : 0.f);
	ArcSound->SetArcDeviation(static_cast<float>(DevV));
	UpdateTorchVisual(bArc, Dt);
	UpdatePostProcess(bHelmetDown, bArc, Dt);
}

void AFzbWeldFixture::AddBeadDeposit(double SMm, double EffOffsetMm, double VolumeMm3)
{
	const double Step = 0.8;  // mm je Raupeninstanz
	if (BeadInstance < 0 || FMath::Abs(SMm - BeadLastS) >= Step)
	{
		BeadLastS = SMm;
		BeadVolume = 0.0;
		BeadInstance = BeadIsm->AddInstance(FTransform::Identity);
	}
	BeadVolume += VolumeMm3;
	const double A = FMath::Clamp(FMath::Sqrt(BeadVolume / Step), 0.3, 8.0);  // a-Mass dieses Stuecks
	const FVector R = RootLineMm(BeadLastS);
	const double Py = R.Y + Perp.X * EffOffsetMm * 0.5 + Bisector.X * A * 0.45;
	const double Pz = R.Z + Perp.Y * EffOffsetMm * 0.5 + Bisector.Y * A * 0.45;
	const FVector C = MmToLocal(BeadLastS, Py, Pz);
	// Kugel-Mesh hat 100 cm Durchmesser: Massstab = mm * 0,001
	const FVector Scale(FMath::Max(1.6, A * 0.9) * 0.001, A * 2.0 * 0.001, A * 1.5 * 0.001);
	const FQuat Rot = FRotator(0.0, 0.0, -45.0).Quaternion();
	BeadIsm->UpdateInstanceTransform(BeadInstance, FTransform(Rot, C, Scale), false, true, true);
}

void AFzbWeldFixture::UpdateTorchVisual(bool bArc, float Dt)
{
	// Richtung vom Drahtende zum Griff aus Anstell- und Neigungswinkel
	const double Wr = FMath::DegreesToRadians(Work);
	const double Tr = FMath::DegreesToRadians(Travel);
	const FVector D = FVector(-FMath::Sin(Tr), -FMath::Cos(Tr) * FMath::Cos(Wr), FMath::Cos(Tr) * FMath::Sin(Wr)).GetSafeNormal();
	const FVector R = RootLineMm(TipS);
	const double ArcLen = 3.0;
	const FVector TipMm(TipS, R.Y + Perp.X * Live.OffsetMm + Bisector.X * ArcLen, R.Z + Perp.Y * Live.OffsetMm + Bisector.Y * ArcLen);
	const FVector ContactMm = TipMm + D * (Ctwd - ArcLen);
	TorchRoot->SetRelativeLocation(MmToLocal(ContactMm.X, ContactMm.Y, ContactMm.Z));
	TorchRoot->SetRelativeRotation(FRotationMatrix::MakeFromZ(D).Rotator());

	const FVector PoolLocal = MmToLocal(TipS, R.Y + Bisector.X * 1.2, R.Z + Bisector.Y * 1.2);
	MoltenPool->SetRelativeLocation(PoolLocal);
	MoltenPool->SetVisibility(bArc);
	ArcLight->SetRelativeLocation(PoolLocal + FVector(0, -0.6, 0.6));
	ArcLight->SetIntensity(bArc ? FMath::FRandRange(1200.f, 2600.f) : 0.f);

	// Kamera folgt dem Brenner entlang der Naht
	FVector Cam = Camera->GetRelativeLocation();
	Cam.X = FMath::FInterpTo(Cam.X, FMath::Clamp(TipS, 0.0, SeamLengthMm) * 0.1, static_cast<double>(Dt), 2.0);
	Camera->SetRelativeLocation(Cam);
}

void AFzbWeldFixture::UpdatePostProcess(bool bHelmetDown, bool bArc, float Dt)
{
	FlashTimer = FMath::Max(0.f, FlashTimer - Dt);
	FPostProcessSettings& P = Camera->PostProcessSettings;
	P.bOverride_AutoExposureBias = true;
	P.bOverride_VignetteIntensity = true;
	P.bOverride_SceneColorTint = true;
	if (bHelmetDown)
	{
		// Automatik-Schweissschutzfilter: hell (Stufe ~4) ohne, dunkel (Stufe ~11) mit Lichtbogen
		P.AutoExposureBias = bArc ? -6.5f : -1.5f;
		P.VignetteIntensity = 1.1f;
		P.SceneColorTint = FLinearColor(0.55f, 0.85f, 0.45f);
	}
	else
	{
		P.AutoExposureBias = FlashTimer > 0.f ? 2.5f * FlashTimer : 0.f;  // Blendung
		P.VignetteIntensity = 0.4f;
		P.SceneColorTint = FLinearColor::White;
	}
}

void AFzbWeldFixture::ClearMarkers()
{
	if (PoreIsm) PoreIsm->ClearInstances();
	if (SpatterIsm) SpatterIsm->ClearInstances();
	if (DefectIsm) DefectIsm->ClearInstances();
}

void AFzbWeldFixture::FinishSeam()
{
	if (!Recorder || !HasSeam()) return;
	Recorder->setEndDwellS(EndDwellS);
	Segments = Recorder->evaluate(Settings, Wire, [this](double S) { return JointAt(S); });
	bEvaluated = true;

	// Sichtbare Unregelmaessigkeiten erzeugen (deterministisch je Segment)
	ClearMarkers();
	for (const fzb::SegmentResult& Seg : Segments)
	{
		if (!Seg.welded) continue;
		FRandomStream Rng(1000 + Seg.index);
		const double A = Seg.throatMm;
		if (Seg.poreIndex >= 0.35)
		{
			const int32 N = 1 + FMath::FloorToInt(Seg.poreIndex * 4.0);
			for (int32 k = 0; k < N; ++k)
			{
				const double S = FMath::Lerp(Seg.s0Mm, Seg.s1Mm, static_cast<double>(Rng.FRand()));
				const FVector R = RootLineMm(S);
				const double D = Rng.FRandRange(0.4f, 1.2f);
				const FVector C = MmToLocal(S, R.Y + Bisector.X * A * 0.85, R.Z + Bisector.Y * A * 0.85);
				PoreIsm->AddInstance(FTransform(FQuat::Identity, C, FVector(D * 0.001)));
			}
		}
		if (!bSpatterRemoved)
		{
			const int32 N = FMath::FloorToInt(Seg.spatterIndex * 8.0);
			for (int32 k = 0; k < N; ++k)
			{
				const double S = FMath::Lerp(Seg.s0Mm, Seg.s1Mm, static_cast<double>(Rng.FRand()));
				const FVector R = RootLineMm(S);
				const bool bOnBase = Rng.FRand() < 0.65f;
				const double Dist = Rng.FRandRange(3.0f, 18.0f) + A;
				const FVector P = bOnBase ? MmToLocal(S, R.Y - Dist, ThicknessMm + 0.2) : MmToLocal(S, R.Y - 0.2, ThicknessMm + Dist);
				const double D = Rng.FRandRange(0.6f, 1.4f);
				SpatterIsm->AddInstance(FTransform(FQuat::Identity, P, FVector(D * 0.001)));
			}
		}
		if (Seg.undercutMm > 0.25)
		{
			// Kerbe am oberen Nahtuebergang (Stegseite)
			const FVector R = RootLineMm(0.5 * (Seg.s0Mm + Seg.s1Mm));
			const FVector C = MmToLocal(0.5 * (Seg.s0Mm + Seg.s1Mm), R.Y - 0.15, R.Z + A * 1.414);
			DefectIsm->AddInstance(FTransform(FQuat::Identity, C, FVector((Seg.s1Mm - Seg.s0Mm) * 0.001, 0.0004, FMath::Min(Seg.undercutMm, 1.5) * 0.001)));
		}
	}
	if (EndDwellS < 0.3 && !Segments.empty() && Segments.back().welded)
	{
		const FVector R = RootLineMm(SeamLengthMm - 1.0);
		const double A = Segments.back().throatMm;
		const FVector C = MmToLocal(SeamLengthMm - 1.5, R.Y + Bisector.X * A * 0.6, R.Z + Bisector.Y * A * 0.6);
		PoreIsm->AddInstance(FTransform(FQuat::Identity, C, FVector(0.0022)));
	}
}

bool AFzbWeldFixture::MeasureThroatAt(const FVector& WorldPoint, FString& OutText)
{
	if (!HasSeam())
	{
		OutText = TEXT("Hier ist noch keine Naht.");
		return false;
	}
	if (!bEvaluated) FinishSeam();
	const FVector L = GetActorTransform().InverseTransformPosition(WorldPoint) * 10.0;  // mm
	const FVector R = RootLineMm(L.X);
	const double Dist = FVector2D(L.Y - R.Y, L.Z - R.Z).Size();
	if (L.X < 0.0 || L.X >= SeamLengthMm || Dist > 22.0)
	{
		OutText = TEXT("Kehlnahtlehre an die Naht ansetzen.");
		return false;
	}
	const int32 I = FMath::Clamp(static_cast<int32>(L.X / Recorder->segmentLengthMm()), 0, static_cast<int32>(Segments.size()) - 1);
	const fzb::SegmentResult& Seg = Segments[static_cast<size_t>(I)];
	if (!Seg.welded)
	{
		OutText = FString::Printf(TEXT("Bei %.0f mm: keine Naht!"), L.X);
		MeasuredSegments.Add(I);
		return true;
	}
	MeasuredSegments.Add(I);
	OutText = FString::Printf(TEXT("Kehlnahtlehre bei %.0f mm:  a = %.1f mm  (Soll a%.0f)   Schenkeldifferenz %.1f mm"), L.X,
							  FMath::RoundToDouble(Seg.throatMm * 10.0) / 10.0, NominalThroatMm, Seg.legAsymmetryMm)
				  .Replace(TEXT("."), TEXT(","));
	return true;
}

bool AFzbWeldFixture::HasVisibleSpatter() const
{
	return SpatterIsm && SpatterIsm->GetInstanceCount() > 0;
}

bool AFzbWeldFixture::Brush(const FVector& WorldPoint, float DeltaSeconds)
{
	if (!HasSeam()) return false;
	const FVector L = GetActorTransform().InverseTransformPosition(WorldPoint) * 10.0;
	const FVector R = RootLineMm(L.X);
	if (L.X < -5.0 || L.X > SeamLengthMm + 5.0 || FVector2D(L.Y - R.Y, L.Z - R.Z).Size() > 30.0) return false;
	BrushTime += DeltaSeconds;
	if (BrushTime >= 3.0f && !bSpatterRemoved)
	{
		bSpatterRemoved = true;
		if (SpatterIsm) SpatterIsm->ClearInstances();
	}
	return true;
}

void AFzbWeldFixture::Tick(float DeltaSeconds)
{
	Super::Tick(DeltaSeconds);
	// Abkuehlen des Geraets auch ausserhalb des Brennermodus
	if (Duty && Mode != EFzbFixtureMode::Torch)
	{
		Duty->advance(DeltaSeconds, false, 0.0);
	}
}
