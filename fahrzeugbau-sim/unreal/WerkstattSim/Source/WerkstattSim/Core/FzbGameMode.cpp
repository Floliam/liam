#include "Core/FzbGameMode.h"

#include "Engine/World.h"
#include "GameFramework/PlayerStart.h"
#include "Jobs/FzbJobDirector.h"
#include "Player/FzbCharacter.h"
#include "UI/FzbHUD.h"
#include "WerkstattSim.h"
#include "World/FzbWorkshopBuilder.h"

AFzbGameMode::AFzbGameMode()
{
	DefaultPawnClass = AFzbCharacter::StaticClass();
	HUDClass = AFzbHUD::StaticClass();
}

void AFzbGameMode::InitGame(const FString& MapName, const FString& Options, FString& ErrorMessage)
{
	Super::InitGame(MapName, Options, ErrorMessage);
	UWorld* World = GetWorld();
	if (!World) return;

	FActorSpawnParameters P;
	P.SpawnCollisionHandlingOverride = ESpawnActorCollisionHandlingMethod::AlwaysSpawn;

	// Die Werkstatt entsteht vor dem Einloggen des Spielers, damit er auf festem Boden startet.
	Builder = World->SpawnActor<AFzbWorkshopBuilder>(AFzbWorkshopBuilder::StaticClass(), FTransform::Identity, P);
	Builder->Build();

	Director = World->SpawnActor<AFzbJobDirector>(AFzbJobDirector::StaticClass(), FTransform::Identity, P);
	Director->Setup(Builder);

	Start = World->SpawnActor<APlayerStart>(APlayerStart::StaticClass(), Builder->GetPlayerStartLocation(), FRotator::ZeroRotator, P);
	UE_LOG(LogFzb, Log, TEXT("Werkstatt aufgebaut."));
}

AActor* AFzbGameMode::ChoosePlayerStart_Implementation(AController* Player)
{
	if (Start) return Start;
	return Super::ChoosePlayerStart_Implementation(Player);
}
