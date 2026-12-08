#pragma once

#include "CoreMinimal.h"
#include "GameFramework/GameModeBase.h"

#include "FzbGameMode.generated.h"

class AFzbWorkshopBuilder;
class AFzbJobDirector;
class APlayerStart;

/** Baut beim Start die Werkstatt auf und setzt Spielfigur, HUD und Auftragsablauf. */
UCLASS()
class WERKSTATTSIM_API AFzbGameMode : public AGameModeBase
{
	GENERATED_BODY()

public:
	AFzbGameMode();
	virtual void InitGame(const FString& MapName, const FString& Options, FString& ErrorMessage) override;
	virtual AActor* ChoosePlayerStart_Implementation(AController* Player) override;

	AFzbJobDirector* GetDirector() const { return Director; }
	AFzbWorkshopBuilder* GetBuilder() const { return Builder; }

private:
	UPROPERTY() TObjectPtr<AFzbWorkshopBuilder> Builder;
	UPROPERTY() TObjectPtr<AFzbJobDirector> Director;
	UPROPERTY() TObjectPtr<APlayerStart> Start;
};
