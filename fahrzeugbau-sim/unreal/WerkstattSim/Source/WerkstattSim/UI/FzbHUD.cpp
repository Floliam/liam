#include "UI/FzbHUD.h"

#include "Core/FzbDataSubsystem.h"
#include "Core/FzbGameMode.h"
#include "Engine/Canvas.h"
#include "Engine/Engine.h"
#include "Engine/Font.h"
#include "Fzb/WeldModel.h"
#include "Jobs/FzbJobDirector.h"
#include "Player/FzbCharacter.h"
#include "Welding/FzbWeldFixture.h"

namespace
{
	const FLinearColor Bg(0.02f, 0.025f, 0.03f, 0.82f);
	const FLinearColor Frame(0.95f, 0.6f, 0.05f, 1.f);   // Werkstatt-Orange
	const FLinearColor Dim(0.6f, 0.62f, 0.65f, 1.f);
	const FLinearColor Good(0.3f, 0.9f, 0.35f, 1.f);
	const FLinearColor Bad(1.0f, 0.3f, 0.25f, 1.f);
	const FLinearColor Warn(1.0f, 0.8f, 0.2f, 1.f);
	const FLinearColor Ink(0.1f, 0.12f, 0.2f, 1.f);       // Zeichnung
	const FLinearColor Paper(0.94f, 0.94f, 0.9f, 0.97f);

	FString Num(double V, int32 Decimals = 1)
	{
		const FString S = Decimals == 0 ? FString::Printf(TEXT("%.0f"), V)
										: (Decimals == 2 ? FString::Printf(TEXT("%.2f"), V) : FString::Printf(TEXT("%.1f"), V));
		return S.Replace(TEXT("."), TEXT(","));
	}
}

// --- Grundelemente ------------------------------------------------------------

void AFzbHUD::Text(const FString& S, float X, float Y, const FLinearColor& C, float Size)
{
	DrawText(S, C, X * Scale, Y * Scale, Font, Size * Scale * 1.15f);
}

float AFzbHUD::TextWidth(const FString& S, float Size)
{
	float W = 0.f, H = 0.f;
	GetTextSize(S, W, H, Font, Size * Scale * 1.15f);
	return W / FMath::Max(Scale, 0.01f);
}

void AFzbHUD::Rect(float X, float Y, float W, float H, const FLinearColor& C)
{
	DrawRect(C, X * Scale, Y * Scale, W * Scale, H * Scale);
}

void AFzbHUD::Line(float X0, float Y0, float X1, float Y1, const FLinearColor& C, float Thickness)
{
	DrawLine(X0 * Scale, Y0 * Scale, X1 * Scale, Y1 * Scale, C, Thickness * Scale);
}

void AFzbHUD::Panel(float X, float Y, float W, float H)
{
	Rect(X, Y, W, H, Bg);
	Rect(X, Y, W, 3.f, Frame);
}

void AFzbHUD::Bar(float X, float Y, float W, const FString& Label, double Value, double Min, double Max, double GoodLo, double GoodHi,
				  const FString& ValueText)
{
	const bool bOk = Value >= GoodLo && Value <= GoodHi;
	Text(Label, X, Y, Dim, 0.9f);
	const float BX = X + 170.f, BW = W - 260.f, BY = Y + 4.f, BH = 14.f;
	Rect(BX, BY, BW, BH, FLinearColor(0.15f, 0.15f, 0.17f, 0.9f));
	const float G0 = BX + BW * static_cast<float>((GoodLo - Min) / (Max - Min));
	const float G1 = BX + BW * static_cast<float>((GoodHi - Min) / (Max - Min));
	Rect(G0, BY, FMath::Max(2.f, G1 - G0), BH, FLinearColor(0.1f, 0.4f, 0.12f, 0.9f));
	const float V = BX + BW * FMath::Clamp(static_cast<float>((Value - Min) / (Max - Min)), 0.f, 1.f);
	Rect(V - 2.f, BY - 3.f, 4.f, BH + 6.f, bOk ? Good : Bad);
	Text(ValueText, BX + BW + 10.f, Y, bOk ? Good : Bad, 0.9f);
}

// --- Hauptfunktion ------------------------------------------------------------

void AFzbHUD::DrawHUD()
{
	Super::DrawHUD();
	MenuRects.Reset();
	if (!Canvas) return;
	Scale = Canvas->SizeY / 1080.f;
	Font = GEngine ? GEngine->GetMediumFont() : nullptr;

	const AFzbGameMode* GM = GetWorld() ? GetWorld()->GetAuthGameMode<AFzbGameMode>() : nullptr;
	AFzbJobDirector* D = GM ? GM->GetDirector() : nullptr;
	AFzbCharacter* C = Cast<AFzbCharacter>(GetOwningPawn());
	if (!D || !C) return;
	AFzbWeldFixture* F = D->GetFixture();

	switch (D->GetPanel())
	{
	case EFzbPanel::Intro: DrawIntro(D); return;
	case EFzbPanel::JobSheet: DrawJobSheet(D); return;
	case EFzbPanel::Device: DrawDevicePanel(D); return;
	case EFzbPanel::Report: DrawReport(D); return;
	case EFzbPanel::MainMenu:
	case EFzbPanel::Pause:
	case EFzbPanel::Settings:
	case EFzbPanel::ConfirmNewGame: DrawMenu(D); return;
	default: break;
	}

	DrawStatus(D, C);
	switch (C->GetControlMode())
	{
	case EFzbControlMode::Torch:
		if (F) DrawTorchHelp(D, F, C);
		break;
	case EFzbControlMode::Position:
		DrawPositionHelp(D);
		break;
	default:
		DrawChecklist(D);
		DrawHotbar(C);
		DrawPrompt(D, C);
		break;
	}
	DrawMessage(D);
}

void AFzbHUD::DrawStatus(AFzbJobDirector* D, AFzbCharacter* C)
{
	const float W = 330.f, X = 1920.f - W - 20.f;
	Panel(X, 20.f, W, 112.f);
	Text(FString::Printf(TEXT("Firmenkonto: %s €"), *Num(D->GetMoney(), 2)), X + 14.f, 30.f);
	Text(FString::Printf(TEXT("Ruf: %d     Uhrzeit: %s"), D->GetReputation(), *D->GetClockText()), X + 14.f, 56.f, Dim);
	FString PPE = TEXT("PSA: –");
	if (C->HasHelmet())
	{
		PPE = FString::Printf(TEXT("Helm %s · Handschuhe · Brille"), C->IsHelmetDown() ? TEXT("UNTEN") : TEXT("oben"));
	}
	Text(PPE, X + 14.f, 82.f, C->IsHelmetDown() ? Good : Dim, 0.9f);
	Text(FString::Printf(TEXT("[F1] Ausbilder-Hilfe: %s"), D->IsHelpOn() ? TEXT("an") : TEXT("aus")), X + 14.f, 104.f, Dim, 0.8f);
}

void AFzbHUD::DrawChecklist(AFzbJobDirector* D)
{
	const auto& Steps = D->GetSteps();
	const int32 Cur = D->GetCurrentStepIndex();
	const float X = 20.f, W = 520.f;
	const float H = 70.f + Steps.Num() * 24.f + (D->IsHelpOn() && Steps.IsValidIndex(Cur) ? 56.f : 0.f);
	Panel(X, 20.f, W, H);
	Text(FString::Printf(TEXT("%s · %s"), *D->GetJob().Id, *D->GetCompany().Name), X + 14.f, 30.f, Frame);
	Text(D->GetJob().Title, X + 14.f, 54.f, FLinearColor::White, 0.85f);
	float Y = 84.f;
	for (int32 i = 0; i < Steps.Num(); ++i)
	{
		const bool bCur = i == Cur;
		const FString Box = Steps[i].bDone ? TEXT("[x]") : (bCur ? TEXT("[>]") : TEXT("[ ]"));
		Text(FString::Printf(TEXT("%s %s"), *Box, *Steps[i].Title.ToString()), X + 14.f, Y, Steps[i].bDone ? Good : (bCur ? FLinearColor::White : Dim), 0.85f);
		Y += 24.f;
	}
	if (D->IsHelpOn() && Steps.IsValidIndex(Cur))
	{
		Rect(X + 10.f, Y + 4.f, W - 20.f, 1.f, Dim);
		Text(Steps[Cur].Hint.ToString(), X + 14.f, Y + 12.f, Warn, 0.8f);
	}
	Text(TEXT("[Tab] Auftrag/Zeichnung   [V] Perspektive   [H] Helm"), X + 14.f, 20.f + H + 6.f, Dim, 0.75f);
}

void AFzbHUD::DrawHotbar(AFzbCharacter* C)
{
	const int32 N = static_cast<int32>(EFzbTool::Count);
	const float SlotW = 170.f, X0 = 960.f - N * SlotW * 0.5f, Y = 1000.f;
	for (int32 i = 0; i < N; ++i)
	{
		const EFzbTool T = static_cast<EFzbTool>(i);
		const bool bSel = C->GetTool() == T;
		const bool bAvail = i == 0 || T == EFzbTool::Torch || C->HasTools();
		Rect(X0 + i * SlotW + 4.f, Y, SlotW - 8.f, 52.f, bSel ? FLinearColor(0.35f, 0.22f, 0.02f, 0.9f) : Bg);
		if (bSel) Rect(X0 + i * SlotW + 4.f, Y, SlotW - 8.f, 3.f, Frame);
		Text(FString::Printf(TEXT("%d"), i + 1), X0 + i * SlotW + 12.f, Y + 6.f, Frame, 0.8f);
		Text(AFzbCharacter::ToolName(T).ToString(), X0 + i * SlotW + 12.f, Y + 26.f, bAvail ? FLinearColor::White : Dim, 0.75f);
	}
}

void AFzbHUD::DrawPrompt(AFzbJobDirector* D, AFzbCharacter* C)
{
	// Fadenkreuz
	Rect(958.f, 538.f, 4.f, 4.f, FLinearColor(1.f, 1.f, 1.f, 0.8f));
	const FText P = D->GetPromptFor(C->GetFocusActor());
	if (!P.IsEmpty())
	{
		const FString S = P.ToString();
		const float W = TextWidth(S) + 30.f;
		Rect(960.f - W * 0.5f, 580.f, W, 36.f, Bg);
		Text(S, 960.f - W * 0.5f + 15.f, 586.f);
	}
}

void AFzbHUD::DrawMessage(AFzbJobDirector* D)
{
	if (D->GetMessageTime() <= 0.f || D->GetMessage().IsEmpty()) return;
	const float A = FMath::Clamp(D->GetMessageTime(), 0.f, 1.f);
	const FString& S = D->GetMessage();
	const float W = FMath::Min(TextWidth(S, 0.9f) + 40.f, 1700.f);
	Rect(960.f - W * 0.5f, 900.f, W, 40.f, FLinearColor(Bg.R, Bg.G, Bg.B, Bg.A * A));
	Text(S, 960.f - W * 0.5f + 20.f, 908.f, FLinearColor(1.f, 1.f, 1.f, A), 0.9f);
}

void AFzbHUD::DrawPositionHelp(AFzbJobDirector* D)
{
	Panel(20.f, 20.f, 560.f, 190.f);
	Text(TEXT("Steg ausrichten (T-Stoß)"), 34.f, 30.f, Frame);
	Text(TEXT("Pfeil links/rechts   Lage zur Anrisslinie"), 34.f, 62.f, FLinearColor::White, 0.85f);
	Text(TEXT("Pfeil hoch/runter    Winkel Steg/Grundblech"), 34.f, 86.f, FLinearColor::White, 0.85f);
	Text(TEXT("Z / X                Steg andrücken / anheben (Spalt)"), 34.f, 110.f, FLinearColor::White, 0.85f);
	Text(TEXT("Umschalt             feine Schritte"), 34.f, 134.f, FLinearColor::White, 0.85f);
	Text(TEXT("[M] messen   [Enter] übernehmen   [E] zurück"), 34.f, 164.f, Warn, 0.85f);
	if (D->IsHelpOn())
	{
		Text(TEXT("Zeichnung: Stegmitte auf Anrisslinie ±1 mm, 90° ±2°, Spalt max. 1 mm. Tipp: 0,5–1° vorstellen gegen Schrumpfverzug."),
			 20.f, 220.f, Warn, 0.8f);
	}
}

void AFzbHUD::DrawTorchHelp(AFzbJobDirector* D, AFzbWeldFixture* F, AFzbCharacter* C)
{
	const FFzbTorchLive& L = F->GetLive();
	const bool bTack = F->IsTackPhase();

	// Fortschritt entlang der Naht
	const float PX = 460.f, PW = 1000.f, PY = 40.f;
	Rect(PX, PY, PW, 10.f, FLinearColor(0.15f, 0.15f, 0.17f, 0.8f));
	const float Pos = PX + PW * FMath::Clamp(static_cast<float>(L.SMm / F->GetSeamLengthMm()), 0.f, 1.f);
	Rect(Pos - 3.f, PY - 6.f, 6.f, 22.f, L.bArc ? Warn : FLinearColor::White);
	for (const FFzbTack& T : F->GetTacks())
	{
		Rect(PX + PW * static_cast<float>(T.SMm / F->GetSeamLengthMm()) - 2.f, PY, 4.f, 10.f, Good);
	}
	Text(bTack ? FString::Printf(TEXT("HEFTEN – %d Heftpunkt(e)   [Enter] Heften fertig"), F->GetTacks().Num())
			   : FString::Printf(TEXT("SCHWEISSEN – Position %s mm von %s mm"), *Num(L.SMm, 0), *Num(F->GetSeamLengthMm(), 0)),
		 PX, PY + 20.f, Frame, 0.9f);

	if (!C->IsHelmetDown())
	{
		Text(TEXT("HELM OBEN – Lichtbogen nie ohne Schutzfilter ansehen! [H]"), PX, PY + 46.f, Bad);
	}
	if (L.bOverheated)
	{
		Text(TEXT("THERMOSCHUTZ – Gerät kühlt ab (Einschaltdauer überschritten)"), PX, PY + 72.f, Bad);
	}

	if (D->IsHelpOn())
	{
		const float X = 20.f, W = 620.f;
		Panel(X, 700.f, W, 260.f);
		Text(TEXT("Ausbilder-Hilfe (Kehlnaht PB, a3)"), X + 14.f, 708.f, Frame, 0.9f);
		Bar(X + 14.f, 740.f, W - 20.f, TEXT("Geschwindigkeit"), L.SpeedMmS, 0.0, 12.0, 4.0, 6.0,
			FString::Printf(TEXT("%s cm/min"), *Num(L.SpeedMmS * 6.0, 0)));
		Bar(X + 14.f, 768.f, W - 20.f, TEXT("Kontaktrohrabstand"), L.CtwdMm, 5.0, 30.0, 10.0, 15.0, FString::Printf(TEXT("%s mm"), *Num(L.CtwdMm, 0)));
		Bar(X + 14.f, 796.f, W - 20.f, TEXT("Anstellwinkel"), L.WorkDeg, 10.0, 80.0, 40.0, 50.0, FString::Printf(TEXT("%s°"), *Num(L.WorkDeg, 0)));
		Bar(X + 14.f, 824.f, W - 20.f, TEXT("Neigung (stechend)"), L.TravelDeg, -40.0, 40.0, 5.0, 20.0, FString::Printf(TEXT("%s°"), *Num(L.TravelDeg, 0)));
		Bar(X + 14.f, 852.f, W - 20.f, TEXT("Lage zur Wurzel"), L.OffsetMm, -6.0, 6.0, -1.0, 1.0, FString::Printf(TEXT("%s mm"), *Num(L.OffsetMm)));
		Bar(X + 14.f, 880.f, W - 20.f, TEXT("Lichtbogenlänge"), L.VoltageDevV, -5.0, 5.0, -1.5, 1.5,
			L.VoltageDevV > 1.5 ? TEXT("zu lang") : (L.VoltageDevV < -1.5 ? TEXT("zu kurz") : TEXT("passt")));
		Bar(X + 14.f, 908.f, W - 20.f, TEXT("Gerätetemperatur"), L.DutyLoad, 0.0, 1.0, 0.0, 0.85, FString::Printf(TEXT("%s %%"), *Num(L.DutyLoad * 100.0, 0)));
		Text(TEXT("Hör hin: gleichmäßiges Knistern = Spannung passt, hartes Knallen = zu kurz, Zischen = zu lang."), X + 14.f, 934.f, Dim, 0.7f);
	}

	Panel(1300.f, 840.f, 600.f, 120.f);
	Text(TEXT("Linke Maustaste   Brennertaster (Lichtbogen)"), 1314.f, 850.f, FLinearColor::White, 0.8f);
	Text(TEXT("Maus              Brenner führen (rechts = Schweißrichtung)"), 1314.f, 872.f, FLinearColor::White, 0.8f);
	Text(TEXT("Mausrad           Abstand    R/F Anstellwinkel    T/G Neigung"), 1314.f, 894.f, FLinearColor::White, 0.8f);
	Text(FString::Printf(TEXT("Bild auf/ab       Empfindlichkeit (%s)    [H] Helm   [E] zurück"), *Num(C->GetTorchSensitivity(), 2)),
		 1314.f, 916.f, FLinearColor::White, 0.8f);
}

void AFzbHUD::DrawIntro(AFzbJobDirector* D)
{
	Rect(0.f, 0.f, 1920.f, 1080.f, FLinearColor(0.f, 0.f, 0.f, 0.55f));
	Panel(360.f, 160.f, 1200.f, 720.f);
	Text(TEXT("FAHRZEUGBAU- UND WERKSTATT-SIMULATOR"), 400.f, 190.f, Frame, 1.6f);
	Text(TEXT("Kapitel 1 – Die erste Werkstatt"), 400.f, 240.f, FLinearColor::White, 1.1f);
	const TCHAR* Lines[] = {
		TEXT("Du hast eine kleine Halle im Gewerbegebiet Talbruck gemietet. Startkapital, ein altes Schweißgerät, ein Werkzeugwagen."),
		TEXT("Bergtal Kommunaltechnik will dir Aufträge geben – aber erst nach einem sauberen Prüfstück."),
		TEXT(""),
		TEXT("Steuerung"),
		TEXT("  W A S D  gehen        Maus  umsehen        E  benutzen        1–6  Werkzeug        Linksklick  Werkzeug benutzen"),
		TEXT("  H  Schweißhelm hoch/runter        V  Ego-/Verfolgerperspektive        Tab  Auftrag und Zeichnung        F1  Ausbilder-Hilfe"),
		TEXT("  Controller: linker Stick gehen, rechter Stick umsehen, A benutzen, Y Helm, RT Werkzeug/Brennertaster, RB Werkzeug wechseln"),
		TEXT(""),
		TEXT("Hinweis: Alle Geräte, Preise und Grenzwerte in Phase 1 sind gekennzeichnete Spielwerte."),
		TEXT("Die Bewertung ist an ISO 5817 angelehnt, ersetzt aber keine Schweißerprüfung."),
	};
	float Y = 300.f;
	for (const TCHAR* L : Lines)
	{
		Text(L, 400.f, Y, FString(L).StartsWith(TEXT("Steuerung")) ? Frame : FLinearColor::White, 0.9f);
		Y += 38.f;
	}
	Text(TEXT("[Enter] Los geht's"), 400.f, 820.f, Warn, 1.1f);
}

void AFzbHUD::DrawJobSheet(AFzbJobDirector* D)
{
	const FFzbJobData& J = D->GetJob();
	const FFzbCompanyData& Co = D->GetCompany();
	Rect(0.f, 0.f, 1920.f, 1080.f, FLinearColor(0.f, 0.f, 0.f, 0.5f));
	Panel(60.f, 60.f, 760.f, 960.f);
	Text(FString::Printf(TEXT("Auftrag %s"), *J.Id), 90.f, 80.f, Frame, 1.3f);
	Text(J.Title, 90.f, 120.f, FLinearColor::White, 1.0f);
	Text(FString::Printf(TEXT("Kunde: %s"), *Co.Name), 90.f, 165.f);
	Text(FString::Printf(TEXT("%s · %s · Tel. %s"), *J.CustomerName, *Co.Address, *Co.Phone), 90.f, 190.f, Dim, 0.8f);
	Text(FString::Printf(TEXT("Branche: %s"), *Co.Sector), 90.f, 212.f, Dim, 0.8f);

	// Beschreibung umbrechen
	float Y = 250.f;
	FString Rest = J.Description;
	while (!Rest.IsEmpty())
	{
		int32 Cut = Rest.Len();
		if (Cut > 82)
		{
			Cut = 82;
			while (Cut > 0 && Rest[Cut] != TEXT(' ')) --Cut;
			if (Cut == 0) Cut = 82;
		}
		Text(Rest.Left(Cut), 90.f, Y, FLinearColor::White, 0.85f);
		Rest = Rest.Mid(Cut).TrimStart();
		Y += 26.f;
	}
	Y += 10.f;
	Text(TEXT("Arbeitsumfang"), 90.f, Y, Frame, 0.9f);
	Y += 28.f;
	for (const FString& S : J.Scope)
	{
		Text(FString::Printf(TEXT("•  %s"), *S), 100.f, Y, FLinearColor::White, 0.8f);
		Y += 24.f;
	}
	Y += 12.f;
	Text(FString::Printf(TEXT("Verfahren: %s   Position: %s   Bewertungsgruppe: %s"), *J.Process, *J.WeldPosition, *J.RequiredLevel), 90.f, Y, FLinearColor::White, 0.85f);
	Y += 26.f;
	Text(FString::Printf(TEXT("Richtzeit: %s min   Termin: %d Tage   Budget: %s €   Schwierigkeit: %d/5"), *Num(J.EstimatedMinutes, 0), J.DeadlineDays,
						 *Num(J.BudgetEur, 0), J.Difficulty), 90.f, Y, FLinearColor::White, 0.85f);
	Y += 34.f;
	FString Notes = J.Notes;
	while (!Notes.IsEmpty())
	{
		int32 Cut = Notes.Len();
		if (Cut > 84)
		{
			Cut = 84;
			while (Cut > 0 && Notes[Cut] != TEXT(' ')) --Cut;
			if (Cut == 0) Cut = 84;
		}
		Text(Notes.Left(Cut), 90.f, Y, Warn, 0.8f);
		Notes = Notes.Mid(Cut).TrimStart();
		Y += 24.f;
	}
	Text(TEXT("[Tab] / [Enter] schließen"), 90.f, 985.f, Dim, 0.85f);

	DrawDrawing(D, 860.f, 60.f, 1000.f, 960.f);
}

void AFzbHUD::DrawDrawing(AFzbJobDirector* D, float X, float Y, float W, float H)
{
	const FFzbJobData& J = D->GetJob();
	Rect(X, Y, W, H, Paper);
	Line(X + 10, Y + 10, X + W - 10, Y + 10, Ink, 2.f);
	Line(X + 10, Y + H - 10, X + W - 10, Y + H - 10, Ink, 2.f);
	Line(X + 10, Y + 10, X + 10, Y + H - 10, Ink, 2.f);
	Line(X + W - 10, Y + 10, X + W - 10, Y + H - 10, Ink, 2.f);

	// Vorderansicht (Schnitt quer zur Naht), Massstab 4:1 -> 1 mm = 4 px
	const float K = 4.f;
	const float T = static_cast<float>(J.ThicknessMm) * K;
	const float BW = 80.f * K, WH = 60.f * K;
	const float OX = X + 120.f, OY = Y + 420.f;  // linke obere Ecke Grundblech
	const float WebX = OX + static_cast<float>(J.ScribeLineFromEdgeMm) * K - T * 0.5f;
	// Grundblech
	Line(OX, OY, OX + BW, OY, Ink, 2.f);
	Line(OX, OY + T, OX + BW, OY + T, Ink, 2.f);
	Line(OX, OY, OX, OY + T, Ink, 2.f);
	Line(OX + BW, OY, OX + BW, OY + T, Ink, 2.f);
	// Steg
	Line(WebX, OY, WebX, OY - WH, Ink, 2.f);
	Line(WebX + T, OY, WebX + T, OY - WH, Ink, 2.f);
	Line(WebX, OY - WH, WebX + T, OY - WH, Ink, 2.f);
	// Kehlnaht links (schraffiertes Dreieck, Schenkel z = a*sqrt(2))
	const float Z = static_cast<float>(J.NominalThroatMm * 1.41421356) * K;
	for (int32 i = 1; i < 8; ++i)
	{
		const float F = i / 8.f;
		Line(WebX - Z * F, OY, WebX, OY - Z * F, Ink, 1.f);  // Schraffur
	}
	Line(WebX - Z, OY, WebX, OY - Z, Ink, 2.f);
	// Masse
	Line(OX, OY + T + 40.f, OX + BW, OY + T + 40.f, Ink, 1.f);
	Text(TEXT("80"), OX + BW * 0.5f - 10.f, OY + T + 18.f, Ink, 0.8f);
	Line(OX, OY + T + 40.f, OX, OY + T + 30.f, Ink, 1.f);
	Line(OX, OY + T + 30.f, OX, OY + T + 50.f, Ink, 1.f);
	Line(OX + BW, OY + T + 30.f, OX + BW, OY + T + 50.f, Ink, 1.f);
	Line(OX, OY + T + 75.f, WebX + T * 0.5f, OY + T + 75.f, Ink, 1.f);
	Line(WebX + T * 0.5f, OY + T + 65.f, WebX + T * 0.5f, OY + T + 85.f, Ink, 1.f);
	Line(OX, OY + T + 65.f, OX, OY + T + 85.f, Ink, 1.f);
	Text(Num(J.ScribeLineFromEdgeMm, 0), OX + 60.f, OY + T + 53.f, Ink, 0.8f);
	Line(WebX + T + 30.f, OY, WebX + T + 30.f, OY - WH, Ink, 1.f);
	Text(TEXT("60"), WebX + T + 38.f, OY - WH * 0.5f, Ink, 0.8f);
	Line(OX + BW + 30.f, OY, OX + BW + 30.f, OY + T, Ink, 1.f);
	Text(TEXT("5"), OX + BW + 38.f, OY - 6.f, Ink, 0.8f);
	Line(WebX - 40.f, OY - WH - 30.f, WebX + T + 40.f, OY - WH - 30.f, Ink, 0.6f);
	Text(TEXT("Stegmitte = Anrisslinie"), WebX - 60.f, OY - WH - 60.f, Ink, 0.7f);
	Text(FString::Printf(TEXT("90° ±%s°"), *Num(J.AngleTolDeg, 0)), WebX - 120.f, OY - 60.f, Ink, 0.8f);

	// Schweisssymbol (Bezugslinie, Pfeil, Kehlnahtdreieck, a-Mass, Laenge, Verfahren)
	const float AX = WebX - Z * 0.5f, AY = OY - Z * 0.5f;
	const float RX = OX - 60.f, RY = Y + 200.f;
	Line(AX, AY, RX + 120.f, RY, Ink, 1.5f);               // Pfeillinie
	Line(AX, AY, AX - 14.f, AY - 4.f, Ink, 1.5f);          // Pfeilspitze
	Line(AX, AY, AX - 6.f, AY - 13.f, Ink, 1.5f);
	Line(RX + 120.f, RY, RX + 420.f, RY, Ink, 1.5f);       // Bezugslinie
	Line(RX + 395.f, RY, RX + 420.f, RY - 22.f, Ink, 1.5f);  // Gabel
	Line(RX + 395.f, RY, RX + 420.f, RY + 22.f, Ink, 1.5f);
	// Kehlnahtsymbol (Dreieck auf der Bezugslinie, Pfeilseite)
	const float SX = RX + 230.f;
	Line(SX, RY, SX, RY + 28.f, Ink, 1.5f);
	Line(SX, RY + 28.f, SX + 28.f, RY, Ink, 1.5f);
	Text(FString::Printf(TEXT("a%s"), *Num(J.NominalThroatMm, 0)), SX - 52.f, RY + 4.f, Ink, 0.9f);
	Text(Num(J.SeamLengthMm, 0), SX + 40.f, RY + 4.f, Ink, 0.9f);
	Text(TEXT("135 / ISO 5817-C"), RX + 428.f, RY - 12.f, Ink, 0.8f);

	// Draufsicht (vereinfacht)
	const float TX = X + 560.f, TY = Y + 250.f, TL = 200.f * 1.6f, TW = 80.f * 1.6f;
	Line(TX, TY, TX + TL, TY, Ink, 1.5f);
	Line(TX, TY + TW, TX + TL, TY + TW, Ink, 1.5f);
	Line(TX, TY, TX, TY + TW, Ink, 1.5f);
	Line(TX + TL, TY, TX + TL, TY + TW, Ink, 1.5f);
	const float SY = TY + 40.f * 1.6f;
	Line(TX, SY - 4.f, TX + TL, SY - 4.f, Ink, 2.f);
	Line(TX, SY + 4.f, TX + TL, SY + 4.f, Ink, 2.f);
	for (int32 i = 0; i < 20; ++i)
	{
		const float PX = TX + 8.f + i * 16.f;
		Line(PX, SY - 4.f, PX + 6.f, SY - 12.f, Ink, 1.f);  // Nahtdarstellung
	}
	Text(TEXT("Draufsicht"), TX, TY - 30.f, Ink, 0.8f);
	Text(TEXT("200"), TX + TL * 0.5f - 15.f, TY + TW + 10.f, Ink, 0.8f);

	// Stueckliste und Schriftfeld
	const float BX = X + 30.f, BY = Y + H - 250.f;
	Text(TEXT("Stückliste"), BX, BY, Ink, 0.9f);
	Text(TEXT("Pos 1   1 St.   Grundblech  Fl 80×5 – 200   S235JR"), BX, BY + 30.f, Ink, 0.8f);
	Text(TEXT("Pos 2   1 St.   Steg        Fl 60×5 – 200   S235JR"), BX, BY + 54.f, Ink, 0.8f);
	Line(BX, BY + 90.f, X + W - 30.f, BY + 90.f, Ink, 1.5f);
	Text(FString::Printf(TEXT("Zeichnung %s-01   Halterungswinkel Prüfstück   Maßstab 4:1 (Ansicht)   Werkstoff S235JR"), *J.Id), BX, BY + 100.f, Ink, 0.8f);
	Text(FString::Printf(TEXT("Allgemeintoleranzen ISO 2768-m   Lage Steg ±%s mm   Spalt max. %s mm   Kunde: %s"), *Num(J.OffsetTolMm, 0),
						 *Num(J.GapMaxMm, 0), *D->GetCompany().Name), BX, BY + 126.f, Ink, 0.8f);
	Text(TEXT("Schweißsymbol: Kehlnaht, Pfeilseite, a-Maß 3 mm, Nahtlänge 200 mm, Prozess 135 (MAG)"), BX, BY + 152.f, Ink, 0.75f);
}

void AFzbHUD::DrawDevicePanel(AFzbJobDirector* D)
{
	Rect(0.f, 0.f, 1920.f, 1080.f, FLinearColor(0.f, 0.f, 0.f, 0.45f));
	Panel(160.f, 90.f, 1600.f, 900.f);
	Text(TEXT("Schweißgerät wählen und einstellen"), 190.f, 110.f, Frame, 1.3f);
	Text(TEXT("Bewertungen: spielinterne Berechnung aus den Gerätedaten – keine Herstellerangaben, keine echten Testergebnisse."), 190.f, 150.f, Dim, 0.75f);

	const auto& Ws = D->GetWelders();
	float Y = 190.f;
	for (int32 i = 0; i < Ws.Num(); ++i)
	{
		const FFzbWelderData& W = Ws[i];
		const bool bSel = i == D->GetDeviceIndex();
		const bool bOwned = D->IsWelderOwned(i);
		Rect(180.f, Y - 6.f, 1560.f, 108.f, bSel ? FLinearColor(0.3f, 0.2f, 0.03f, 0.8f) : FLinearColor(0.08f, 0.09f, 0.1f, 0.8f));
		Text(FString::Printf(TEXT("%s%s"), bSel ? TEXT("> ") : TEXT("   "), *W.Name), 196.f, Y, bOwned ? FLinearColor::White : Dim);
		Text(bOwned ? FString(TEXT("vorhanden")) : FString::Printf(TEXT("kaufen: %s €"), *Num(W.PriceEur, 0)), 1500.f, Y, bOwned ? Good : Warn);
		Text(FString::Printf(TEXT("%s · %s–%s A · ED %s %% bei %s A · %s · %s kg"), *FString::Join(W.Processes, TEXT("/")), *Num(W.MinCurrentA, 0),
							 *Num(W.MaxCurrentA, 0), *Num(W.DutyCycleAtMaxPct, 0), *Num(W.MaxCurrentA, 0),
							 W.bSynergic ? TEXT("Synergie") : TEXT("Stufenschalter"), *Num(W.WeightKg, 0)),
			 216.f, Y + 28.f, Dim, 0.8f);
		const FFzbToolRating R = UFzbDataSubsystem::RateWelder(W);
		Text(FString::Printf(TEXT("Leistung %s · Zuverlässigkeit %s · Bedienbarkeit %s · Wartung %s · Preis/Leistung %s  (je 0–10)"), *Num(R.Leistung),
							 *Num(R.Zuverlaessigkeit), *Num(R.Bedienbarkeit), *Num(R.Wartung), *Num(R.PreisLeistung)),
			 216.f, Y + 52.f, Dim, 0.8f);
		Text(W.Description.Left(150), 216.f, Y + 76.f, Dim, 0.7f);
		Y += 120.f;
	}

	// Einstellungen
	Y += 10.f;
	const FFzbWelderData* W = Ws.IsValidIndex(D->GetDeviceIndex()) ? &Ws[D->GetDeviceIndex()] : nullptr;
	Text(TEXT("Einstellung (Draht G3Si1 Ø 1,0 mm, Schutzgas M21)"), 190.f, Y, Frame);
	Y += 36.f;
	Text(FString::Printf(TEXT("Drahtvorschub      %s m/min   =  Strom ca. %s A          [Pfeil li/re]  (Umschalt: größere Schritte)"),
						 *Num(D->GetMenuWireFeed()), *Num(D->GetMenuCurrent(), 0)), 210.f, Y);
	Y += 30.f;
	Text(FString::Printf(TEXT("Spannung           %s V   %s          [Z] [X]"), *Num(D->GetMenuVoltage()),
						 W && W->bSynergic ? TEXT("(Synergiekennlinie + Korrektur)") : TEXT("(Stufenschalter)")), 210.f, Y);
	Y += 30.f;
	Text(FString::Printf(TEXT("Schutzgas          %s l/min          [C] [V]"), *Num(D->GetMenuGasFlow(), 0)), 210.f, Y);
	Y += 40.f;
	if (D->IsHelpOn())
	{
		const double I = D->GetMenuCurrent();
		Text(FString::Printf(TEXT("Ausbilder: Für a3 an 5 mm etwa 4 m/min (≈ 140 A). Normalspannung U = 14 V + 0,05 · I = %s V. Gas 10–15 l/min."),
							 *Num(fzb::idealVoltageV(I))), 210.f, Y, Warn, 0.85f);
		Y += 28.f;
		Text(TEXT("Ausbilder: Wärmeeinbringung Q = 0,8 · U · I / v (EN 1011-1). Zu schnell = kleines a-Maß und Bindefehler, zu langsam = Überhöhung und Verzug."),
			 210.f, Y, Warn, 0.75f);
	}
	Text(TEXT("[Pfeil hoch/runter] Gerät   [Enter] übernehmen / kaufen   [Tab] abbrechen"), 190.f, 950.f, Dim, 0.9f);
}

void AFzbHUD::DrawReport(AFzbJobDirector* D)
{
	const FFzbReportView& R = D->GetReport();
	Rect(0.f, 0.f, 1920.f, 1080.f, FLinearColor(0.f, 0.f, 0.f, 0.55f));
	Panel(80.f, 50.f, 1760.f, 980.f);
	Text(FString::Printf(TEXT("Prüfbericht %s – %s"), *D->GetJob().Id, *D->GetJob().Title), 110.f, 70.f, Frame, 1.2f);
	const FLinearColor VC = R.bAccepted ? Good : (R.Verdict.StartsWith(TEXT("Nach")) ? Warn : Bad);
	Text(FString::Printf(TEXT("%s   ·   Bewertungsgruppe %s (gefordert %s)   ·   Gesamt %s / 100 Punkte"), *R.Verdict, *R.Level, *R.RequiredLevel,
						 *Num(R.OverallScore, 0)), 110.f, 112.f, VC, 1.1f);
	Text(FString::Printf(TEXT("Schweißnaht %s (50 %%)  ·  Maßhaltigkeit %s (15 %%)  ·  Vorbereitung %s (15 %%)  ·  Arbeitssicherheit %s (10 %%)  ·  Wirtschaftlichkeit %s (10 %%)"),
						 *Num(R.WeldScore, 0), *Num(R.AssemblyScore, 0), *Num(R.PrepScore, 0), *Num(R.SafetyScore, 0), *Num(R.EconomyScore, 0)),
		 110.f, 150.f, Dim, 0.8f);

	float Y = 190.f;
	Text(TEXT("Messwerte"), 110.f, Y, Frame, 0.9f);
	Y += 28.f;
	for (const FString& S : R.Measurements)
	{
		Text(S, 120.f, Y, FLinearColor::White, 0.78f);
		Y += 23.f;
	}
	Y += 12.f;
	Text(TEXT("Feststellungen"), 110.f, Y, Frame, 0.9f);
	Y += 28.f;
	for (const FString& S : R.Findings)
	{
		if (Y > 900.f) break;
		Text(S.Left(170), 120.f, Y, S.StartsWith(TEXT(" ")) ? Dim : FLinearColor::White, 0.75f);
		Y += 22.f;
	}

	float CY = 190.f;
	Text(TEXT("Nachkalkulation (Spielwerte)"), 1290.f, CY, Frame, 0.9f);
	CY += 28.f;
	for (const FString& S : R.CostLines)
	{
		Text(S, 1290.f, CY, FLinearColor::White, 0.72f);
		CY += 22.f;
	}
	CY += 10.f;
	Text(FString::Printf(TEXT("Firmenkonto: +%s € Erlös, −%s € direkte Kosten"), *Num(R.Payment, 2), *Num(R.CostDirect, 2)), 1290.f, CY, Dim, 0.72f);
	CY += 22.f;
	Text(FString::Printf(TEXT("Ruf: %+d"), R.ReputationDelta), 1290.f, CY, R.ReputationDelta >= 0 ? Good : Bad, 0.8f);

	Text(R.bAccepted ? TEXT("[Enter] schließen   [N] neues Prüfstück schweißen")
					 : TEXT("[Enter] / [N] neuer Versuch mit neuem Material   [Tab] schließen"),
		 110.f, 990.f, Warn, 0.9f);
}

// --- Spielmenues ----------------------------------------------------------------

void AFzbHUD::DrawMenu(AFzbJobDirector* D)
{
	const bool bMain = D->GetPanel() == EFzbPanel::MainMenu;
	// Hauptmenue: Werkstatt im Hintergrund sichtbar; links ein dunkles Band wie bei Spielemenues
	Rect(0.f, 0.f, 1920.f, 1080.f, FLinearColor(0.f, 0.f, 0.f, bMain ? 0.25f : 0.5f));
	Rect(0.f, 0.f, 860.f, 1080.f, FLinearColor(0.01f, 0.012f, 0.016f, 0.86f));
	Rect(860.f, 0.f, 4.f, 1080.f, Frame);

	const float X = 120.f;
	Text(D->GetMenuTitle(), X, 150.f, Frame, 2.4f);
	if (bMain)
	{
		Text(TEXT("Fahrzeugbau und Werkstatt  ·  Kapitel 1: Die erste Werkstatt"), X, 230.f, Dim, 1.f);
	}

	const TArray<FString> Items = D->GetMenuItems();
	const bool bSettings = D->GetPanel() == EFzbPanel::Settings;
	const float Step = bSettings ? 58.f : 70.f;
	const float H = bSettings ? 48.f : 58.f;
	const float W = 660.f;
	float Y = bSettings ? 270.f : 340.f;
	for (int32 i = 0; i < Items.Num(); ++i)
	{
		const bool bSel = i == D->GetMenuIndex();
		if (bSel)
		{
			Rect(X - 20.f, Y, W, H, FLinearColor(0.95f, 0.6f, 0.05f, 0.22f));
			Rect(X - 20.f, Y, 6.f, H, Frame);
		}
		Text(Items[i], X + 6.f, Y + (bSettings ? 9.f : 12.f), bSel ? FLinearColor::White : Dim, bSettings ? 1.15f : 1.4f);
		MenuRects.Add(FBox2D(FVector2D((X - 20.f) * Scale, Y * Scale), FVector2D((X - 20.f + W) * Scale, (Y + H) * Scale)));
		Y += Step;
	}

	Text(D->GetMenuFootnote(), X, 1010.f, Dim, 0.8f);
	if (D->GetMessageTime() > 0.f) Text(D->GetMessage(), X, 960.f, Warn, 0.95f);
}
