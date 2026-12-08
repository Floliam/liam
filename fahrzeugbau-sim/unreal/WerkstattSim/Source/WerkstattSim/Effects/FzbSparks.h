// Einfaches Funken-/Spritzer-Partikelsystem auf der CPU (Instanced Static Mesh).
// Phase 1 kommt damit ohne Niagara-Asset aus; Phase 7 ersetzt es durch Niagara.
// Die Komponente arbeitet in Weltkoordinaten.
#pragma once

#include "CoreMinimal.h"
#include "Components/SceneComponent.h"

#include "FzbSparks.generated.h"

class UInstancedStaticMeshComponent;

UCLASS(ClassGroup = (Fzb), meta = (BlueprintSpawnableComponent))
class WERKSTATTSIM_API UFzbSparksComponent : public USceneComponent
{
	GENERATED_BODY()

public:
	UFzbSparksComponent();
	virtual void TickComponent(float DeltaTime, ELevelTick TickType, FActorComponentTickFunction* ThisTickFunction) override;

	/** Erzeugt Funken an einem Weltpunkt. Dir = Hauptrichtung, Spread 0..1. */
	void Emit(const FVector& WorldPos, const FVector& Dir, int32 Count, float Speed, float Spread);

	FLinearColor Color = FLinearColor(1.0f, 0.75f, 0.25f);

private:
	struct FSpark
	{
		FVector Pos;
		FVector Vel;
		float Life;
	};
	TArray<FSpark> Sparks;
	static constexpr int32 MaxSparks = 220;
	void EnsureIsm();

	UPROPERTY() TObjectPtr<UInstancedStaticMeshComponent> Ism;
};
