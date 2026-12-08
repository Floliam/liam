// Hilfsfunktionen zum Aufbau von Graybox-Geometrie aus den Engine-Grundformen.
// Phase 1 kommt so ohne eigene .uasset-Dateien aus; in Phase 7 (Polish) werden
// die Grundformen durch Nanite-Modelle und PBR-Materialien ersetzt.
#pragma once

#include "CoreMinimal.h"

class AActor;
class USceneComponent;
class UStaticMesh;
class UStaticMeshComponent;
class UPrimitiveComponent;
class UMaterialInterface;

namespace FzbShapes
{
	UStaticMesh* Cube();      // 100 cm Wuerfel, Pivot in der Mitte
	UStaticMesh* Sphere();    // 100 cm Durchmesser
	UStaticMesh* Cylinder();  // 100 cm Durchmesser, 100 cm hoch, Achse Z
	UMaterialInterface* BaseMaterial();  // /Engine/BasicShapes/BasicShapeMaterial (Parameter "Color")

	/** Erzeugt und registriert eine Mesh-Komponente. SizeCm = Aussenmass in cm. */
	UStaticMeshComponent* Add(AActor* Owner, USceneComponent* Parent, UStaticMesh* Mesh, const FVector& LocalPos,
							  const FVector& SizeCm, const FLinearColor& Color,
							  const FRotator& LocalRot = FRotator::ZeroRotator, bool bCollision = true);

	inline UStaticMeshComponent* Box(AActor* Owner, USceneComponent* Parent, const FVector& LocalPos,
									 const FVector& SizeCm, const FLinearColor& Color,
									 const FRotator& LocalRot = FRotator::ZeroRotator, bool bCollision = true)
	{
		return Add(Owner, Parent, Cube(), LocalPos, SizeCm, Color, LocalRot, bCollision);
	}

	void SetColor(UPrimitiveComponent* Comp, const FLinearColor& Color);

	/** Farben der Werkstatt (sRGB-nahe lineare Werte). */
	namespace Col
	{
		const FLinearColor Concrete(0.32f, 0.32f, 0.30f);
		const FLinearColor Asphalt(0.06f, 0.06f, 0.065f);
		const FLinearColor Wall(0.55f, 0.56f, 0.55f);
		const FLinearColor Steel(0.45f, 0.46f, 0.48f);
		const FLinearColor BrightSteel(0.78f, 0.79f, 0.80f);
		const FLinearColor MillScale(0.07f, 0.075f, 0.085f);
		const FLinearColor DarkSteel(0.12f, 0.12f, 0.13f);
		const FLinearColor Blue(0.03f, 0.12f, 0.35f);
		const FLinearColor Red(0.45f, 0.03f, 0.02f);
		const FLinearColor Yellow(0.85f, 0.62f, 0.02f);
		const FLinearColor White(0.85f, 0.85f, 0.83f);
		const FLinearColor Wood(0.35f, 0.22f, 0.10f);
		const FLinearColor Green(0.05f, 0.25f, 0.08f);
		const FLinearColor Rubber(0.02f, 0.02f, 0.02f);
	}
}
