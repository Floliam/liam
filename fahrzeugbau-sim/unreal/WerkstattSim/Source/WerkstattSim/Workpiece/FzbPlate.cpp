#include "Workpiece/FzbPlate.h"

#include "Components/StaticMeshComponent.h"
#include "Math/RandomStream.h"
#include "World/FzbShapes.h"

using namespace FzbShapes;

namespace
{
	constexpr double MmToCm = 0.1;
}

AFzbPlate::AFzbPlate()
{
	PrimaryActorTick.bCanEverTick = false;
	Root = CreateDefaultSubobject<USceneComponent>(TEXT("Root"));
	Root->SetMobility(EComponentMobility::Movable);
	RootComponent = Root;
}

void AFzbPlate::Init(const FString& InLabel, double InLengthMm, double InWidthMm, double InThicknessMm,
					 double InZoneCenterYMm, double InZoneWidthMm, bool bInScribeLine, double InScribeYMm, int32 Seed)
{
	Label = InLabel;
	LengthMm = InLengthMm;
	WidthMm = InWidthMm;
	ThicknessMm = InThicknessMm;
	ZoneCenterYMm = InZoneCenterYMm;
	ZoneWidthMm = InZoneWidthMm;

	const FVector SizeCm(LengthMm * MmToCm, WidthMm * MmToCm, ThicknessMm * MmToCm);
	Body = Box(this, Root, SizeCm * 0.5, SizeCm, Col::MillScale);

	// Schweisszone in 10-mm-Zellen
	FRandomStream Rng(Seed);
	const int32 N = FMath::Max(1, FMath::CeilToInt(LengthMm / CellMm));
	Cleanliness.SetNum(N);
	for (int32 i = 0; i < N; ++i)
	{
		Cleanliness[i] = 0.12 + 0.12 * Rng.FRand();  // Walzhaut, stellenweise Flugrost
		const double X0 = i * CellMm;
		const double Len = FMath::Min(CellMm, LengthMm - X0);
		const FVector Pos((X0 + Len * 0.5) * MmToCm, ZoneCenterYMm * MmToCm, ThicknessMm * MmToCm + 0.004);
		UStaticMeshComponent* Cell = Box(this, Root, Pos, FVector(Len * MmToCm, ZoneWidthMm * MmToCm, 0.006),
										 Col::MillScale, FRotator::ZeroRotator, false);
		CellMeshes.Add(Cell);
		UpdateCellVisual(i);
	}
	// Schnittgrat an beiden Laengskanten der Oberseite
	for (int32 k = 0; k < 2; ++k)
	{
		const double Y = (k == 0 ? 0.4 : WidthMm - 0.4);
		BurrMeshes.Add(Box(this, Root, FVector(LengthMm * 0.5 * MmToCm, Y * MmToCm, ThicknessMm * MmToCm + 0.03),
						   FVector(LengthMm * MmToCm, 0.08, 0.06), FLinearColor(0.5f, 0.5f, 0.52f), FRotator::ZeroRotator, false));
	}
	// Anrisslinie (Reissnadel) auf dem Grundblech
	if (bInScribeLine)
	{
		Box(this, Root, FVector(LengthMm * 0.5 * MmToCm, InScribeYMm * MmToCm, ThicknessMm * MmToCm + 0.008),
			FVector(LengthMm * MmToCm, 0.03, 0.004), Col::White, FRotator::ZeroRotator, false);
	}
}

FVector AFzbPlate::LocalMmToWorld(const FVector& Mm) const
{
	return GetActorTransform().TransformPosition(Mm * MmToCm);
}

bool AFzbPlate::Grind(const FVector& WorldPoint, float DeltaSeconds, bool& bRemovedBurr)
{
	bRemovedBurr = false;
	const FVector L = GetActorTransform().InverseTransformPosition(WorldPoint) / MmToCm;  // mm
	if (L.X < -3.0 || L.X > LengthMm + 3.0 || L.Y < -3.0 || L.Y > WidthMm + 3.0) return false;
	if (L.Z < ThicknessMm - 2.0) return false;  // nur Oberseite / Kanten bearbeitbar

	// Grat: Scheibe innerhalb 4 mm der Kante
	for (int32 k = 0; k < 2; ++k)
	{
		const double EdgeY = (k == 0 ? 0.0 : WidthMm);
		if (bBurr[k] && FMath::Abs(L.Y - EdgeY) < 4.0)
		{
			BurrProgress[k] += DeltaSeconds;
			if (BurrProgress[k] > 1.2f)  // ca. 1,2 s entlang der Kante
			{
				bBurr[k] = false;
				bRemovedBurr = true;
				if (BurrMeshes.IsValidIndex(k) && BurrMeshes[k]) BurrMeshes[k]->SetVisibility(false);
			}
		}
	}
	// Schweisszone: Scheibe ueberdeckt ca. 1,5 Zellen
	const double Half = ZoneWidthMm * 0.5 + 4.0;
	if (FMath::Abs(L.Y - ZoneCenterYMm) <= Half)
	{
		const double U = L.X / CellMm - 0.5;
		const int32 I0 = FMath::FloorToInt(U);
		const double F = U - I0;
		const double Rate = 0.95 * DeltaSeconds;  // ~1 s je Zelle bis metallisch blank
		for (int32 d = 0; d <= 1; ++d)
		{
			const int32 I = I0 + d;
			if (!Cleanliness.IsValidIndex(I)) continue;
			const double W = (d == 0 ? 1.0 - F : F);
			Cleanliness[I] = FMath::Min(1.0, Cleanliness[I] + Rate * (0.4 + 0.6 * W));
			UpdateCellVisual(I);
		}
	}
	return true;  // auch ausserhalb der Zone fliegen Funken (verschwendete Zeit)
}

void AFzbPlate::UpdateCellVisual(int32 Index)
{
	if (!CellMeshes.IsValidIndex(Index) || !CellMeshes[Index]) return;
	const double C = Cleanliness[Index];
	const FLinearColor Rust(0.18f, 0.08f, 0.04f);
	FLinearColor Dirty = FMath::Lerp(Col::MillScale, Rust, 0.35f);
	SetColor(CellMeshes[Index], FMath::Lerp(Dirty, Col::BrightSteel, static_cast<float>(C)));
}

double AFzbPlate::GetCleanlinessAtMm(double XMm) const
{
	if (Cleanliness.Num() == 0) return 0.0;
	const int32 I = FMath::Clamp(FMath::FloorToInt(XMm / CellMm), 0, Cleanliness.Num() - 1);
	return Cleanliness[I];
}

double AFzbPlate::GetMeanCleanliness() const
{
	double S = 0.0;
	for (double C : Cleanliness) S += C;
	return Cleanliness.Num() ? S / Cleanliness.Num() : 0.0;
}

double AFzbPlate::GetMinCleanliness() const
{
	double M = 1.0;
	for (double C : Cleanliness) M = FMath::Min(M, C);
	return M;
}
