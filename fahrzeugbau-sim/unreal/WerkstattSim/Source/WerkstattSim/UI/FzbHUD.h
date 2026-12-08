// HUD der Phase 1, direkt auf das Canvas gezeichnet (keine Widget-Assets noetig).
// Phase 7 ersetzt es durch ein UMG/CommonUI-Interface; die Daten kommen dann
// weiterhin aus AFzbJobDirector, AFzbCharacter und AFzbWeldFixture.
#pragma once

#include "CoreMinimal.h"
#include "GameFramework/HUD.h"

#include "FzbHUD.generated.h"

class AFzbJobDirector;
class AFzbCharacter;
class AFzbWeldFixture;
class UFont;

UCLASS()
class WERKSTATTSIM_API AFzbHUD : public AHUD
{
	GENERATED_BODY()

public:
	virtual void DrawHUD() override;

	/** Bildschirmrechtecke der Menuezeilen des letzten Bildes (fuer Maus-Auswahl). */
	const TArray<FBox2D>& GetMenuRects() const { return MenuRects; }

private:
	// Grundelemente (Koordinaten in 1920x1080-Referenzpixeln, werden skaliert)
	void Text(const FString& S, float X, float Y, const FLinearColor& C = FLinearColor::White, float Size = 1.f);
	float TextWidth(const FString& S, float Size = 1.f);
	void Rect(float X, float Y, float W, float H, const FLinearColor& C);
	void Line(float X0, float Y0, float X1, float Y1, const FLinearColor& C, float Thickness = 1.5f);
	void Panel(float X, float Y, float W, float H);
	void Bar(float X, float Y, float W, const FString& Label, double Value, double Min, double Max, double GoodLo, double GoodHi, const FString& ValueText);

	void DrawStatus(AFzbJobDirector* D, AFzbCharacter* C);
	void DrawChecklist(AFzbJobDirector* D);
	void DrawHotbar(AFzbCharacter* C);
	void DrawPrompt(AFzbJobDirector* D, AFzbCharacter* C);
	void DrawMessage(AFzbJobDirector* D);
	void DrawTorchHelp(AFzbJobDirector* D, AFzbWeldFixture* F, AFzbCharacter* C);
	void DrawPositionHelp(AFzbJobDirector* D);
	void DrawIntro(AFzbJobDirector* D);
	void DrawJobSheet(AFzbJobDirector* D);
	void DrawDrawing(AFzbJobDirector* D, float X, float Y, float W, float H);
	void DrawDevicePanel(AFzbJobDirector* D);
	void DrawReport(AFzbJobDirector* D);
	void DrawMenu(AFzbJobDirector* D);

	TArray<FBox2D> MenuRects;

	float Scale = 1.f;
	UFont* Font = nullptr;
};
