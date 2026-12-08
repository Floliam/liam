#include "World/FzbStation.h"

#include "Components/StaticMeshComponent.h"

AFzbStation::AFzbStation()
{
	PrimaryActorTick.bCanEverTick = true;
	Root = CreateDefaultSubobject<USceneComponent>(TEXT("Root"));
	Root->SetMobility(EComponentMobility::Movable);
	RootComponent = Root;
}

void AFzbStation::SetupDoorPanel(UStaticMeshComponent* Panel, float FullHeightCm)
{
	DoorPanel = Panel;
	DoorHeight = FullHeightCm;
	if (Panel)
	{
		DoorBaseScale = Panel->GetRelativeScale3D();
		DoorBasePos = Panel->GetRelativeLocation();
	}
}

void AFzbStation::Tick(float DeltaSeconds)
{
	Super::Tick(DeltaSeconds);
	if (!DoorPanel) return;
	const float Target = bDoorOpen ? 1.f : 0.f;
	DoorAlpha = FMath::FInterpConstantTo(DoorAlpha, Target, DeltaSeconds, 0.35f);  // ca. 3 s Laufzeit
	// Das Tor rollt nach oben auf: Hoehe schrumpft, Unterkante wandert nach oben.
	const float Visible = FMath::Lerp(DoorHeight, 25.f, DoorAlpha);
	FVector S = DoorBaseScale;
	S.Z = Visible / 100.f;
	DoorPanel->SetRelativeScale3D(S);
	FVector P = DoorBasePos;
	P.Z = DoorBasePos.Z + (DoorHeight - Visible) * 0.5f;
	DoorPanel->SetRelativeLocation(P);
}
