#include "World/FzbWorkshopBuilder.h"

#include "Components/DirectionalLightComponent.h"
#include "Components/ExponentialHeightFogComponent.h"
#include "Components/PointLightComponent.h"
#include "Components/SkyAtmosphereComponent.h"
#include "Components/SkyLightComponent.h"
#include "Components/StaticMeshComponent.h"
#include "Engine/World.h"
#include "Welding/FzbWeldFixture.h"
#include "World/FzbShapes.h"
#include "World/FzbStation.h"

using namespace FzbShapes;

AFzbWorkshopBuilder::AFzbWorkshopBuilder()
{
	PrimaryActorTick.bCanEverTick = false;
	Root = CreateDefaultSubobject<USceneComponent>(TEXT("Root"));
	Root->SetMobility(EComponentMobility::Movable);
	RootComponent = Root;
}

bool AFzbWorkshopBuilder::IsInsideHall(const FVector& P)
{
	return P.X > 40.0 && P.X < HallLength && FMath::Abs(P.Y) < HallHalfWidth && P.Z < HallHeight;
}

void AFzbWorkshopBuilder::Build()
{
	BuildEnvironment();
	BuildYard();
	BuildHall();
	BuildFurniture();
}

void AFzbWorkshopBuilder::BuildEnvironment()
{
	// Sonne
	UDirectionalLightComponent* Sun = NewObject<UDirectionalLightComponent>(this, TEXT("Sonne"));
	Sun->SetMobility(EComponentMobility::Movable);
	Sun->SetupAttachment(Root);
	Sun->SetRelativeRotation(FRotator(-38.f, 35.f, 0.f));
	Sun->SetIntensity(9.f);  // Lux
	Sun->SetAtmosphereSunLight(true);
	Sun->RegisterComponent();
	AddInstanceComponent(Sun);

	USkyAtmosphereComponent* Sky = NewObject<USkyAtmosphereComponent>(this, TEXT("Atmosphaere"));
	Sky->SetupAttachment(Root);
	Sky->RegisterComponent();
	AddInstanceComponent(Sky);

	USkyLightComponent* SkyLight = NewObject<USkyLightComponent>(this, TEXT("Himmelslicht"));
	SkyLight->SetMobility(EComponentMobility::Movable);
	SkyLight->bRealTimeCapture = true;
	SkyLight->SetupAttachment(Root);
	SkyLight->RegisterComponent();
	AddInstanceComponent(SkyLight);

	UExponentialHeightFogComponent* Fog = NewObject<UExponentialHeightFogComponent>(this, TEXT("Dunst"));
	Fog->SetupAttachment(Root);
	Fog->SetFogDensity(0.01f);
	Fog->RegisterComponent();
	AddInstanceComponent(Fog);

	// Hallenbeleuchtung: 2 Reihen x 4 Leuchten unter dem Dach
	for (int32 Row = 0; Row < 2; ++Row)
	{
		for (int32 Ci = 0; Ci < 4; ++Ci)
		{
			const FVector Pos(250.0 + Ci * 500.0, Row == 0 ? -330.0 : 330.0, HallHeight - 50.0);
			Box(this, Root, Pos + FVector(0, 0, 8), FVector(150, 20, 6), Col::White, FRotator::ZeroRotator, false);
			UPointLightComponent* L = NewObject<UPointLightComponent>(this);
			L->SetMobility(EComponentMobility::Movable);
			L->IntensityUnits = ELightUnits::Lumens;
			L->Intensity = 9000.f;
			L->AttenuationRadius = 1400.f;
			L->SetLightColor(FLinearColor(1.0f, 0.96f, 0.9f));
			L->SetupAttachment(Root);
			L->SetRelativeLocation(Pos);
			L->RegisterComponent();
			AddInstanceComponent(L);
		}
	}
}

void AFzbWorkshopBuilder::BuildYard()
{
	// Firmengelaende (Asphalt) und Zufahrtsstrasse
	Box(this, Root, FVector(0, 0, -6), FVector(9000, 9000, 12), Col::Asphalt);
	Box(this, Root, FVector(-2200, 0, 0.6), FVector(700, 9000, 1), FLinearColor(0.035f, 0.035f, 0.04f), FRotator::ZeroRotator, false);
	for (int32 i = -8; i <= 8; ++i)
	{
		Box(this, Root, FVector(-2200, i * 500.0, 1.2), FVector(15, 250, 0.5), Col::White, FRotator::ZeroRotator, false);
	}
	// Parkplatzmarkierungen vor der Halle
	for (int32 i = 0; i < 4; ++i)
	{
		Box(this, Root, FVector(-700, 300.0 + i * 300.0, 1.0), FVector(500, 8, 0.5), Col::White, FRotator::ZeroRotator, false);
	}

	// Alter Firmenwagen (Kastenwagen) – Platzhalter fuer das spaetere fahrbare Fahrzeug
	const FVector Van(-800, -450, 0);
	Box(this, Root, Van + FVector(-40, 0, 125), FVector(420, 200, 190), Col::White);
	Box(this, Root, Van + FVector(230, 0, 95), FVector(130, 196, 130), Col::White);
	Box(this, Root, Van + FVector(270, 0, 135), FVector(60, 180, 50), FLinearColor(0.05f, 0.07f, 0.09f), FRotator(-20, 0, 0), false);
	Box(this, Root, Van + FVector(-40, 101, 120), FVector(380, 2, 30), Col::Red, FRotator::ZeroRotator, false);
	for (const double X : {-150.0, 200.0})
	{
		for (const double Y : {-95.0, 95.0})
		{
			Add(this, Root, Cylinder(), Van + FVector(X, Y, 35), FVector(70, 70, 25), Col::Rubber, FRotator(0, 0, 90));
		}
	}
	// Stahltraeger-Stapel im Aussenlager
	for (int32 i = 0; i < 5; ++i)
	{
		Box(this, Root, FVector(-300, 1300 + i * 30.0, 15 + (i % 2) * 20.0), FVector(600, 20, 20), Col::DarkSteel);
	}
}

void AFzbWorkshopBuilder::BuildHall()
{
	const double L = HallLength, W = HallHalfWidth, H = HallHeight, T = 30.0;
	// Hallenboden
	Box(this, Root, FVector(L / 2, 0, -4.75), FVector(L, 2 * W, 10.5), Col::Concrete);
	// Rueckwand, Seitenwaende
	Box(this, Root, FVector(L + T / 2, 0, H / 2), FVector(T, 2 * W + 2 * T, H), Col::Wall);
	Box(this, Root, FVector(L / 2, -W - T / 2, H / 2), FVector(L + 2 * T, T, H), Col::Wall);
	Box(this, Root, FVector(L / 2, W + T / 2, H / 2), FVector(L + 2 * T, T, H), Col::Wall);
	// Stirnwand mit Toroeffnung (500 x 450 cm)
	const double DoorW = 500.0, DoorH = 450.0;
	const double SideW = W + T - DoorW / 2;
	Box(this, Root, FVector(-T / 2, -(DoorW / 2 + SideW / 2), H / 2), FVector(T, SideW, H), Col::Wall);
	Box(this, Root, FVector(-T / 2, (DoorW / 2 + SideW / 2), H / 2), FVector(T, SideW, H), Col::Wall);
	Box(this, Root, FVector(-T / 2, 0, DoorH + (H - DoorH) / 2), FVector(T, DoorW, H - DoorH), Col::Wall);
	// Fensterband (dunkle Glasflaechen) an den Seitenwaenden
	for (int32 i = 0; i < 5; ++i)
	{
		for (const double S : {-1.0, 1.0})
		{
			Box(this, Root, FVector(200 + i * 400.0, S * (W + 1), 420), FVector(300, 4, 110),
				FLinearColor(0.15f, 0.2f, 0.25f), FRotator::ZeroRotator, false);
		}
	}
	// Dach
	Box(this, Root, FVector(L / 2, 0, H + T / 2), FVector(L + 2 * T, 2 * W + 2 * T, T), Col::Wall);
	// Gelbe Bodenmarkierung (Fahrweg)
	for (const double Y : {-180.0, 180.0})
	{
		Box(this, Root, FVector(L / 2, Y, 0.8), FVector(L - 100, 10, 0.5), Col::Yellow, FRotator::ZeroRotator, false);
	}
	// Firmenschild ueber dem Tor
	Box(this, Root, FVector(-T - 2, 0, 520), FVector(4, 420, 70), Col::Blue, FRotator::ZeroRotator, false);

	// Rolltor als Station
	AFzbStation* Door = SpawnStation(EFzbStationKind::RollDoor, NSLOCTEXT("Fzb", "Door", "Rolltor"), FVector(-T / 2, 0, 0));
	if (Door)
	{
		UStaticMeshComponent* Panel = Box(Door, nullptr, FVector(0, 0, DoorH / 2), FVector(12, DoorW, DoorH), FLinearColor(0.25f, 0.27f, 0.3f));
		Door->SetupDoorPanel(Panel, static_cast<float>(DoorH));
		// Bedienschalter innen neben dem Tor
		Box(Door, nullptr, FVector(30, DoorW / 2 + 40, 130), FVector(8, 15, 25), Col::Yellow);
	}
}

AFzbStation* AFzbWorkshopBuilder::SpawnStation(EFzbStationKind Kind, const FText& Name, const FVector& Location, const FRotator& Rot)
{
	FActorSpawnParameters P;
	P.SpawnCollisionHandlingOverride = ESpawnActorCollisionHandlingMethod::AlwaysSpawn;
	AFzbStation* S = GetWorld()->SpawnActor<AFzbStation>(AFzbStation::StaticClass(), Location, Rot, P);
	if (S)
	{
		S->Kind = Kind;
		S->DisplayName = Name;
		Stations.Add(Kind, S);
	}
	return S;
}

AFzbStation* AFzbWorkshopBuilder::GetStation(EFzbStationKind Kind) const
{
	const TObjectPtr<AFzbStation>* S = Stations.Find(Kind);
	return S ? S->Get() : nullptr;
}

void AFzbWorkshopBuilder::BuildFurniture()
{
	// Auftragstafel neben dem Tor
	if (AFzbStation* Board = SpawnStation(EFzbStationKind::JobBoard, NSLOCTEXT("Fzb", "Board", "Auftragstafel"), FVector(20, 480, 0)))
	{
		Box(Board, nullptr, FVector(0, 0, 160), FVector(6, 180, 110), Col::White);
		Box(Board, nullptr, FVector(-1, 0, 160), FVector(8, 188, 118), Col::DarkSteel);
		Box(Board, nullptr, FVector(4, -40, 175), FVector(1, 30, 42), FLinearColor(0.9f, 0.85f, 0.4f), FRotator::ZeroRotator, false);
	}
	// Spind mit Schutzausruestung
	if (AFzbStation* Locker = SpawnStation(EFzbStationKind::Locker, NSLOCTEXT("Fzb", "Locker", "Spind (Schutzausrüstung)"), FVector(300, -660, 0)))
	{
		Box(Locker, nullptr, FVector(0, 0, 100), FVector(60, 50, 200), FLinearColor(0.15f, 0.25f, 0.35f));
		Box(Locker, nullptr, FVector(0, 26, 110), FVector(2, 2, 30), Col::Steel, FRotator::ZeroRotator, false);
	}
	// Werkzeugwagen
	if (AFzbStation* Trolley = SpawnStation(EFzbStationKind::ToolTrolley, NSLOCTEXT("Fzb", "Trolley", "Werkzeugwagen"), FVector(950, -620, 0)))
	{
		Box(Trolley, nullptr, FVector(0, 0, 55), FVector(70, 45, 85), Col::Red);
		for (int32 i = 0; i < 4; ++i)
		{
			Box(Trolley, nullptr, FVector(0, 23, 30 + i * 18.0), FVector(60, 2, 2), Col::Steel, FRotator::ZeroRotator, false);
		}
		for (const double X : {-30.0, 30.0})
		{
			Add(Trolley, nullptr, Cylinder(), FVector(X, 0, 6), FVector(12, 12, 4), Col::Rubber, FRotator(0, 0, 90), false);
		}
	}
	// Werkbank mit Schraubstock (Vorbereitung)
	{
		const FVector Bench(650, -615, 0);
		Box(this, Root, Bench + FVector(0, 0, 87), FVector(200, 75, 6), Col::Wood);
		for (const double X : {-90.0, 90.0})
			for (const double Y : {-30.0, 30.0})
				Box(this, Root, Bench + FVector(X, Y, 42), FVector(6, 6, 84), Col::DarkSteel);
		Box(this, Root, Bench + FVector(80, 25, 100), FVector(20, 14, 20), Col::Blue);  // Schraubstock
		PrepBenchTop = Bench + FVector(-30, 5, 90);
	}
	// Schweisstisch
	{
		const FVector Table(1200, -300, 0);
		Box(this, Root, Table + FVector(0, 0, 88.5), FVector(140, 90, 3), Col::DarkSteel);
		for (const double X : {-62.0, 62.0})
			for (const double Y : {-38.0, 38.0})
				Box(this, Root, Table + FVector(X, Y, 43.5), FVector(6, 6, 87), Col::DarkSteel);
		// Station "Schweisstisch" als unsichtbarer Interaktionsbereich ueber der Tischplatte
		if (AFzbStation* T = SpawnStation(EFzbStationKind::WeldTable, NSLOCTEXT("Fzb", "Table", "Schweißtisch"), Table))
		{
			UStaticMeshComponent* Zone = Box(T, nullptr, FVector(0, 0, 93), FVector(136, 86, 6), Col::DarkSteel);
			// Nur der Interaktions-Trace (ECC_Camera) trifft die Zone; Werkzeug-Traces
			// (ECC_Visibility) gehen hindurch auf die Werkstuecke.
			Zone->SetVisibility(false);
			Zone->SetCollisionResponseToAllChannels(ECR_Ignore);
			Zone->SetCollisionResponseToChannel(ECC_Camera, ECR_Block);
		}
		// Schweissvorhang (gelb) als Blendschutz zur Halle
		Box(this, Root, Table + FVector(0, 160, 100), FVector(220, 2, 200), FLinearColor(0.6f, 0.35f, 0.02f), FRotator::ZeroRotator, false);

		FActorSpawnParameters P;
		P.SpawnCollisionHandlingOverride = ESpawnActorCollisionHandlingMethod::AlwaysSpawn;
		Fixture = GetWorld()->SpawnActor<AFzbWeldFixture>(AFzbWeldFixture::StaticClass(), Table + FVector(-10, 0, 90), FRotator::ZeroRotator, P);
	}
	// Schweissgeraet auf Fahrwagen + Gasflasche
	if (AFzbStation* Cart = SpawnStation(EFzbStationKind::WelderCart, NSLOCTEXT("Fzb", "Welder", "MAG-Schweißgerät"), FVector(1200, -470, 0)))
	{
		Box(Cart, nullptr, FVector(0, 0, 25), FVector(80, 45, 6), Col::DarkSteel);
		Box(Cart, nullptr, FVector(0, 0, 65), FVector(70, 40, 75), Col::Blue);
		Box(Cart, nullptr, FVector(-36, 0, 80), FVector(2, 30, 20), FLinearColor(0.02f, 0.02f, 0.02f), FRotator::ZeroRotator, false);
		Add(Cart, nullptr, Cylinder(), FVector(50, 0, 75), FVector(22, 22, 150), FLinearColor(0.2f, 0.35f, 0.2f));
		Add(Cart, nullptr, Cylinder(), FVector(50, 0, 155), FVector(6, 6, 12), Col::Steel, FRotator::ZeroRotator, false);
	}
	// Materialregal
	if (AFzbStation* Rack = SpawnStation(EFzbStationKind::MaterialRack, NSLOCTEXT("Fzb", "Rack", "Materialregal"), FVector(1750, -610, 0)))
	{
		for (const double X : {-80.0, 80.0})
			Box(Rack, nullptr, FVector(X, 0, 120), FVector(8, 60, 240), Col::Yellow);
		for (int32 i = 0; i < 4; ++i)
		{
			Box(Rack, nullptr, FVector(0, 0, 40 + i * 55.0), FVector(170, 60, 4), Col::Blue);
			Box(Rack, nullptr, FVector(0, 0, 47 + i * 55.0), FVector(160, 40, 8), Col::MillScale, FRotator::ZeroRotator, false);
		}
	}
	// Meisterbuero (Schreibtisch) – Abgabe und Pruefbericht
	if (AFzbStation* Desk = SpawnStation(EFzbStationKind::MasterDesk, NSLOCTEXT("Fzb", "Desk", "Meister Huber (Abnahme)"), FVector(420, 560, 0)))
	{
		Box(Desk, nullptr, FVector(0, 0, 75), FVector(140, 75, 5), Col::Wood);
		Box(Desk, nullptr, FVector(0, 0, 37), FVector(130, 65, 70), FLinearColor(0.2f, 0.2f, 0.22f));
		Box(Desk, nullptr, FVector(0, 20, 105), FVector(5, 50, 32), FLinearColor(0.02f, 0.02f, 0.02f));
		// Meister als einfache Figur
		Add(Desk, nullptr, Cylinder(), FVector(-70, -10, 85), FVector(45, 45, 130), FLinearColor(0.1f, 0.15f, 0.35f));
		Add(Desk, nullptr, Sphere(), FVector(-70, -10, 168), FVector(26, 26, 28), FLinearColor(0.75f, 0.55f, 0.42f));
	}
	// Druckluft-Kompressor, Stahlprofile, Faesser als Werkstattinventar
	Box(this, Root, FVector(1900, 550, 60), FVector(120, 60, 120), Col::Red);
	Add(this, Root, Cylinder(), FVector(1900, 380, 45), FVector(55, 55, 90), Col::Blue);
	Add(this, Root, Cylinder(), FVector(1830, 380, 45), FVector(55, 55, 90), Col::Green);
	for (int32 i = 0; i < 3; ++i)
	{
		Box(this, Root, FVector(1500, 620 - i * 25.0, 10), FVector(500, 15, 15), Col::DarkSteel);
	}
	// Hebebuehne (Arbeitsflaeche fuer spaetere Fahrzeugauftraege)
	for (const double Y : {120.0, 400.0})
	{
		Box(this, Root, FVector(1300, Y, 100), FVector(30, 30, 200), Col::Blue);
		Box(this, Root, FVector(1300, Y, 2), FVector(60, 60, 4), Col::DarkSteel);
	}
}
