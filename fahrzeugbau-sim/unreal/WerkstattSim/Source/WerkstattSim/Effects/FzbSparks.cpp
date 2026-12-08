#include "Effects/FzbSparks.h"

#include "Components/InstancedStaticMeshComponent.h"
#include "World/FzbShapes.h"

UFzbSparksComponent::UFzbSparksComponent()
{
	PrimaryComponentTick.bCanEverTick = true;
	SetUsingAbsoluteLocation(true);
	SetUsingAbsoluteRotation(true);
	SetUsingAbsoluteScale(true);
}

void UFzbSparksComponent::EnsureIsm()
{
	// Erst bei Bedarf anlegen (nicht waehrend der Registrierung dieser Komponente).
	if (!Ism && GetOwner() && GetWorld())
	{
		Ism = NewObject<UInstancedStaticMeshComponent>(GetOwner());
		Ism->SetStaticMesh(FzbShapes::Cube());
		Ism->SetMobility(EComponentMobility::Movable);
		Ism->SetCollisionEnabled(ECollisionEnabled::NoCollision);
		Ism->SetCastShadow(false);
		Ism->SetUsingAbsoluteLocation(true);
		Ism->SetUsingAbsoluteRotation(true);
		Ism->SetUsingAbsoluteScale(true);
		Ism->SetWorldTransform(FTransform::Identity);
		Ism->RegisterComponent();
		GetOwner()->AddInstanceComponent(Ism);
		FzbShapes::SetColor(Ism, Color);
	}
}

void UFzbSparksComponent::Emit(const FVector& WorldPos, const FVector& Dir, int32 Count, float Speed, float Spread)
{
	EnsureIsm();
	const FVector D = Dir.GetSafeNormal();
	for (int32 i = 0; i < Count && Sparks.Num() < MaxSparks; ++i)
	{
		const FVector R = FMath::VRand() * Spread;
		FSpark S;
		S.Pos = WorldPos;
		S.Vel = (D + R).GetSafeNormal() * Speed * FMath::FRandRange(0.4f, 1.0f);
		S.Life = FMath::FRandRange(0.15f, 0.6f);
		Sparks.Add(S);
	}
}

void UFzbSparksComponent::TickComponent(float DeltaTime, ELevelTick TickType, FActorComponentTickFunction* ThisTickFunction)
{
	Super::TickComponent(DeltaTime, TickType, ThisTickFunction);
	if (!Ism || (Sparks.Num() == 0 && Ism->GetInstanceCount() == 0)) return;
	const FVector Gravity(0.0, 0.0, -980.0);
	for (int32 i = Sparks.Num() - 1; i >= 0; --i)
	{
		FSpark& S = Sparks[i];
		S.Life -= DeltaTime;
		S.Vel += Gravity * DeltaTime;
		S.Pos += S.Vel * DeltaTime;
		if (S.Life <= 0.f || S.Pos.Z < 0.0)
		{
			Sparks.RemoveAtSwap(i);
		}
	}
	// Instanzen an die Partikelzahl anpassen und Transformationen setzen
	const int32 Want = Sparks.Num();
	while (Ism->GetInstanceCount() < Want) Ism->AddInstance(FTransform::Identity, /*bWorldSpace*/ true);
	while (Ism->GetInstanceCount() > Want) Ism->RemoveInstance(Ism->GetInstanceCount() - 1);
	for (int32 i = 0; i < Want; ++i)
	{
		const FSpark& S = Sparks[i];
		const FVector V = S.Vel.GetSafeNormal();
		const float Len = FMath::Clamp(static_cast<float>(S.Vel.Size()) * 0.004f, 0.15f, 1.2f);  // Leuchtspur
		const FTransform T(FRotationMatrix::MakeFromX(V).ToQuat(), S.Pos, FVector(Len / 100.f, 0.0012f, 0.0012f));
		Ism->UpdateInstanceTransform(i, T, /*bWorldSpace*/ true, /*bMarkRenderStateDirty*/ i == Want - 1, /*bTeleport*/ true);
	}
}
