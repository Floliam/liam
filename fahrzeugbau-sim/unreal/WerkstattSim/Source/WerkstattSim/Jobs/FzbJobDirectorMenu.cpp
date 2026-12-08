// Spielmenues des Directors: Hauptmenue beim Start, Pausemenue (Esc/P/Start),
// Einstellungen (Grafik ueber UGameUserSettings, Steuerung im Spielstand) und
// "Neues Spiel". Gezeichnet werden sie von AFzbHUD::DrawMenu.
#include "Jobs/FzbJobDirector.h"

#include "Core/FzbCompanySubsystem.h"
#include "Core/FzbSaveGame.h"
#include "Engine/Engine.h"
#include "Engine/GameInstance.h"
#include "Engine/World.h"
#include "GameFramework/GameUserSettings.h"
#include "GameFramework/PlayerController.h"
#include "Kismet/GameplayStatics.h"
#include "Kismet/KismetSystemLibrary.h"
#include "Player/FzbCharacter.h"
#include "UObject/Package.h"
#include "UI/FzbHUD.h"
#include "Welding/FzbWeldFixture.h"
#include "WerkstattSim.h"

namespace
{
	enum class EAct : uint8
	{
		Play, NewGame, Settings, Quit,
		Resume, JobSheet, ToMainMenu,
		Quality, Window, Resolution, VSync, Fps, Mouse, Torch, AutoDetect, ApplyBack, Cancel,
		ConfirmYes, ConfirmNo
	};

	const int32 FpsChoices[] = { 30, 60, 90, 120, 144, 0 };  // 0 = unbegrenzt
	constexpr int32 NumFps = UE_ARRAY_COUNT(FpsChoices);

	const TCHAR* QualityName(int32 Q)
	{
		switch (Q)
		{
		case 0: return TEXT("Niedrig");
		case 1: return TEXT("Mittel");
		case 2: return TEXT("Hoch");
		case 3: return TEXT("Episch");
		default: return TEXT("Kino");
		}
	}

	const TCHAR* WindowName(int32 W)
	{
		switch (W)
		{
		case 0: return TEXT("Vollbild");
		case 1: return TEXT("Randloses Vollbild");
		default: return TEXT("Fenster");
		}
	}

	EWindowMode::Type ToWindowMode(int32 W)
	{
		switch (W)
		{
		case 0: return EWindowMode::Fullscreen;
		case 1: return EWindowMode::WindowedFullscreen;
		default: return EWindowMode::Windowed;
		}
	}

	FString Dec2(float V) { return FString::Printf(TEXT("%.2f"), V).Replace(TEXT("."), TEXT(",")); }

	UGameUserSettings* GUS() { return GEngine ? GEngine->GetGameUserSettings() : nullptr; }
}

void AFzbJobDirector::InitMenus()
{
	UFzbCompanySubsystem* Co = GetGameInstance() ? GetGameInstance()->GetSubsystem<UFzbCompanySubsystem>() : nullptr;
	if (Co && Co->bSkipMainMenuOnce)
	{
		// "Neues Spiel" hat die Werkstatt neu geladen: direkt mit der Einfuehrung beginnen
		Co->bSkipMainMenuOnce = false;
		Panel = EFzbPanel::Intro;
		bIntroShown = true;
	}
	else
	{
		Panel = EFzbPanel::MainMenu;
		MenuIndex = 0;
	}

	// Erster Start eines gepackten Spiels: Grafikstufe per Leistungstest an den PC anpassen
	if (!GIsEditor)
	{
		if (UGameUserSettings* S = GUS())
		{
			if (S->GetLastCPUBenchmarkResult() < 0.f)
			{
				S->RunHardwareBenchmark();
				S->ApplyHardwareBenchmarkResults();
				UE_LOG(LogFzb, Log, TEXT("Leistungstest: Grafikstufe %d"), S->GetOverallScalabilityLevel());
			}
		}
	}
}

bool AFzbJobDirector::IsMenuPanel() const
{
	return Panel == EFzbPanel::MainMenu || Panel == EFzbPanel::Pause || Panel == EFzbPanel::Settings ||
		   Panel == EFzbPanel::ConfirmNewGame;
}

void AFzbJobDirector::TickMenus()
{
	// Spiel anhalten, solange ein Menue offen ist (Spielzeit und Lichtbogen stehen)
	const bool bWantPause = IsMenuPanel();
	if (bWantPause != bPausedByMenu)
	{
		UGameplayStatics::SetGamePaused(this, bWantPause);
		bPausedByMenu = bWantPause;
	}
	if (AFzbCharacter* C = GetPlayerChar())
	{
		if (APlayerController* PC = Cast<APlayerController>(C->GetController())) UpdateMenuInputMode(PC);
	}
}

void AFzbJobDirector::UpdateMenuInputMode(APlayerController* PC)
{
	const bool bWant = IsMenuPanel();
	if (bWant == bMenuCursor) return;
	bMenuCursor = bWant;
	PC->bShowMouseCursor = bWant;
	if (bWant)
	{
		FInputModeGameAndUI Mode;
		Mode.SetHideCursorDuringCapture(false);
		Mode.SetLockMouseToViewportBehavior(EMouseLockMode::DoNotLock);
		PC->SetInputMode(Mode);
	}
	else
	{
		PC->SetInputMode(FInputModeGameOnly());
	}
	LastMouse = FVector2D(-1.0, -1.0);
}

void AFzbJobDirector::OpenMenu(EFzbPanel InPanel)
{
	Panel = InPanel;
	MenuIndex = 0;
}

void AFzbJobDirector::OpenPauseMenu(AFzbCharacter* Char)
{
	if (!Char) return;
	// Laufenden Lichtbogen sauber beenden (wie Loslassen des Brennertasters)
	if (Char->GetControlMode() == EFzbControlMode::Torch)
	{
		if (AFzbWeldFixture* F = GetFixture())
		{
			F->TorchInput(FVector2D::ZeroVector, 0.f, 0.f, 0.f, false, Char->IsHelmetDown(), true, 1.f / 60.f);
		}
	}
	ModeBeforePanel = Char->GetControlMode();
	Char->SetControlMode(EFzbControlMode::Panel);
	OpenMenu(EFzbPanel::Pause);
}

TArray<uint8> AFzbJobDirector::GetMenuActions() const
{
	TArray<uint8> A;
	auto Add = [&A](EAct X) { A.Add(static_cast<uint8>(X)); };
	const UFzbCompanySubsystem* Co = GetGameInstance() ? GetGameInstance()->GetSubsystem<UFzbCompanySubsystem>() : nullptr;
	const bool bProgress = Co && Co->GetSave() && (Co->GetSave()->JobsAttempted > 0 || Co->GetSave()->OwnedWelderIds.Num() > 1);
	switch (Panel)
	{
	case EFzbPanel::MainMenu:
		Add(EAct::Play);
		if (bProgress) Add(EAct::NewGame);
		Add(EAct::Settings);
		Add(EAct::Quit);
		break;
	case EFzbPanel::Pause:
		Add(EAct::Resume);
		Add(EAct::JobSheet);
		Add(EAct::Settings);
		Add(EAct::ToMainMenu);
		Add(EAct::Quit);
		break;
	case EFzbPanel::Settings:
		Add(EAct::Quality);
		Add(EAct::Window);
		Add(EAct::Resolution);
		Add(EAct::VSync);
		Add(EAct::Fps);
		Add(EAct::Mouse);
		Add(EAct::Torch);
		Add(EAct::AutoDetect);
		Add(EAct::ApplyBack);
		Add(EAct::Cancel);
		break;
	case EFzbPanel::ConfirmNewGame:
		Add(EAct::ConfirmNo);
		Add(EAct::ConfirmYes);
		break;
	default:
		break;
	}
	return A;
}

TArray<FString> AFzbJobDirector::GetMenuItems() const
{
	TArray<FString> Out;
	const UFzbCompanySubsystem* Co = GetGameInstance() ? GetGameInstance()->GetSubsystem<UFzbCompanySubsystem>() : nullptr;
	const bool bStarted = bIntroShown || (Co && Co->GetSave() && Co->GetSave()->JobsAttempted > 0);
	for (const uint8 Raw : GetMenuActions())
	{
		switch (static_cast<EAct>(Raw))
		{
		case EAct::Play: Out.Add(bStarted ? TEXT("Weiterspielen") : TEXT("Spiel starten")); break;
		case EAct::NewGame: Out.Add(TEXT("Neues Spiel")); break;
		case EAct::Settings: Out.Add(TEXT("Einstellungen")); break;
		case EAct::Quit: Out.Add(TEXT("Speichern und beenden")); break;
		case EAct::Resume: Out.Add(TEXT("Weiter")); break;
		case EAct::JobSheet: Out.Add(TEXT("Auftrag und Zeichnung")); break;
		case EAct::ToMainMenu: Out.Add(TEXT("Hauptmenü")); break;
		case EAct::Quality: Out.Add(FString::Printf(TEXT("Grafikqualität:  < %s >"), QualityName(OptQuality))); break;
		case EAct::Window: Out.Add(FString::Printf(TEXT("Anzeige:  < %s >"), WindowName(OptWindow))); break;
		case EAct::Resolution:
		{
			const FIntPoint R = Resolutions.IsValidIndex(OptRes) ? Resolutions[OptRes] : FIntPoint(1920, 1080);
			Out.Add(FString::Printf(TEXT("Auflösung:  < %d x %d >"), R.X, R.Y));
			break;
		}
		case EAct::VSync: Out.Add(FString::Printf(TEXT("VSync:  < %s >"), bOptVSync ? TEXT("An") : TEXT("Aus"))); break;
		case EAct::Fps:
		{
			const int32 F = FpsChoices[FMath::Clamp(OptFps, 0, NumFps - 1)];
			Out.Add(F > 0 ? FString::Printf(TEXT("Bildrate max.:  < %d >"), F) : FString(TEXT("Bildrate max.:  < unbegrenzt >")));
			break;
		}
		case EAct::Mouse: Out.Add(FString::Printf(TEXT("Mausempfindlichkeit:  < %s >"), *Dec2(OptMouse))); break;
		case EAct::Torch: Out.Add(FString::Printf(TEXT("Brennerempfindlichkeit:  < %s >"), *Dec2(OptTorch))); break;
		case EAct::AutoDetect: Out.Add(TEXT("Grafik automatisch erkennen")); break;
		case EAct::ApplyBack: Out.Add(TEXT("Übernehmen")); break;
		case EAct::Cancel: Out.Add(TEXT("Abbrechen")); break;
		case EAct::ConfirmYes: Out.Add(TEXT("Ja, Spielstand löschen und neu beginnen")); break;
		case EAct::ConfirmNo: Out.Add(TEXT("Nein, zurück")); break;
		}
	}
	return Out;
}

FString AFzbJobDirector::GetMenuTitle() const
{
	switch (Panel)
	{
	case EFzbPanel::MainMenu: return TEXT("WERKSTATT-SIMULATOR");
	case EFzbPanel::Pause: return TEXT("PAUSE");
	case EFzbPanel::Settings: return TEXT("EINSTELLUNGEN");
	case EFzbPanel::ConfirmNewGame: return TEXT("NEUES SPIEL?");
	default: return FString();
	}
}

FString AFzbJobDirector::GetMenuFootnote() const
{
	switch (Panel)
	{
	case EFzbPanel::MainMenu:
		return FString::Printf(TEXT("Firmenkonto %s €  ·  Ruf %d  ·  Version 0.1 (Phase 1)"),
							   *FString::Printf(TEXT("%.2f"), GetMoney()).Replace(TEXT("."), TEXT(",")), GetReputation());
	case EFzbPanel::Settings:
		return TEXT("Pfeiltasten/Steuerkreuz: auswählen und Wert ändern  ·  Enter/Klick: ändern  ·  Rechtsklick: zurückblättern  ·  Esc: Abbrechen");
	case EFzbPanel::ConfirmNewGame:
		return TEXT("Kontostand, Ruf, gekaufte Geräte und Bestwerte werden gelöscht. Einstellungen bleiben erhalten.");
	default:
		return TEXT("Pfeiltasten/Maus: auswählen  ·  Enter/Klick: bestätigen  ·  Esc: zurück");
	}
}

void AFzbJobDirector::HandleMenuInput(APlayerController* PC)
{
	auto Pressed = [PC](const FKey& K) { return PC->WasInputKeyJustPressed(K); };
	const TArray<uint8> Acts = GetMenuActions();
	const int32 N = Acts.Num();
	if (N == 0) return;
	MenuIndex = FMath::Clamp(MenuIndex, 0, N - 1);

	// Maus: Zeile unter dem Zeiger auswaehlen, Klick loest aus
	float MX = 0.f, MY = 0.f;
	if (PC->GetMousePosition(MX, MY))
	{
		const FVector2D M(MX, MY);
		const bool bMoved = !M.Equals(LastMouse, 0.5);
		LastMouse = M;
		if (const AFzbHUD* H = Cast<AFzbHUD>(PC->GetHUD()))
		{
			const TArray<FBox2D>& Rects = H->GetMenuRects();
			for (int32 i = 0; i < Rects.Num() && i < N; ++i)
			{
				if (!Rects[i].IsInside(M)) continue;
				if (bMoved) MenuIndex = i;
				if (Pressed(EKeys::LeftMouseButton)) { MenuIndex = i; ActivateMenuItem(i, +1, PC); return; }
				if (Pressed(EKeys::RightMouseButton)) { MenuIndex = i; ActivateMenuItem(i, -1, PC); return; }
			}
		}
	}

	// Tastatur und Controller
	if (Pressed(EKeys::Up) || Pressed(EKeys::W) || Pressed(EKeys::Gamepad_DPad_Up)) MenuIndex = (MenuIndex + N - 1) % N;
	if (Pressed(EKeys::Down) || Pressed(EKeys::S) || Pressed(EKeys::Gamepad_DPad_Down)) MenuIndex = (MenuIndex + 1) % N;

	const EAct Cur = static_cast<EAct>(Acts[MenuIndex]);
	const bool bValueItem = Cur >= EAct::Quality && Cur <= EAct::Torch;
	if (bValueItem && (Pressed(EKeys::Left) || Pressed(EKeys::A) || Pressed(EKeys::Gamepad_DPad_Left))) { ActivateMenuItem(MenuIndex, -1, PC); return; }
	if (bValueItem && (Pressed(EKeys::Right) || Pressed(EKeys::D) || Pressed(EKeys::Gamepad_DPad_Right))) { ActivateMenuItem(MenuIndex, +1, PC); return; }
	if (Pressed(EKeys::Enter) || Pressed(EKeys::SpaceBar) || Pressed(EKeys::Gamepad_FaceButton_Bottom))
	{
		ActivateMenuItem(MenuIndex, +1, PC);
		return;
	}

	const bool bBack = Pressed(EKeys::Escape) || Pressed(EKeys::BackSpace) || Pressed(EKeys::Gamepad_FaceButton_Right) ||
					   Pressed(EKeys::Gamepad_Special_Right) || (Panel == EFzbPanel::Pause && Pressed(EKeys::P));
	if (!bBack) return;
	switch (Panel)
	{
	case EFzbPanel::Pause: ClosePanel(); break;
	case EFzbPanel::Settings: OpenMenu(SettingsReturn); break;
	case EFzbPanel::ConfirmNewGame: OpenMenu(EFzbPanel::MainMenu); break;
	default: break;  // im Hauptmenue gibt es kein "zurueck"
	}
}

void AFzbJobDirector::ActivateMenuItem(int32 Index, int32 Dir, APlayerController* PC)
{
	const TArray<uint8> Acts = GetMenuActions();
	if (!Acts.IsValidIndex(Index)) return;
	UFzbCompanySubsystem* Co = GetGameInstance() ? GetGameInstance()->GetSubsystem<UFzbCompanySubsystem>() : nullptr;

	switch (static_cast<EAct>(Acts[Index]))
	{
	case EAct::Play:
	{
		const bool bFirst = !bIntroShown && !(Co && Co->GetSave() && Co->GetSave()->JobsAttempted > 0);
		if (bFirst)
		{
			bIntroShown = true;
			Panel = EFzbPanel::Intro;
		}
		else
		{
			ClosePanel();
		}
		break;
	}
	case EAct::NewGame: OpenMenu(EFzbPanel::ConfirmNewGame); MenuIndex = 0; break;
	case EAct::ConfirmNo: OpenMenu(EFzbPanel::MainMenu); break;
	case EAct::ConfirmYes: StartNewGame(); break;
	case EAct::Settings:
		SettingsReturn = Panel;
		LoadSettingsFromEngine();
		OpenMenu(EFzbPanel::Settings);
		break;
	case EAct::Quit:
		if (Co) Co->Save();
		UKismetSystemLibrary::QuitGame(this, PC, EQuitPreference::Quit, false);
		break;
	case EAct::Resume: ClosePanel(); break;
	case EAct::JobSheet:
		if (StartTime < 0.0) StartTime = GetWorld()->GetTimeSeconds();
		Panel = EFzbPanel::JobSheet;
		break;
	case EAct::ToMainMenu: OpenMenu(EFzbPanel::MainMenu); break;

	case EAct::Quality: OptQuality = (OptQuality + Dir + 5) % 5; break;
	case EAct::Window: OptWindow = (OptWindow + Dir + 3) % 3; break;
	case EAct::Resolution:
		if (Resolutions.Num() > 0) OptRes = (OptRes + Dir + Resolutions.Num()) % Resolutions.Num();
		break;
	case EAct::VSync: bOptVSync = !bOptVSync; break;
	case EAct::Fps: OptFps = (OptFps + Dir + NumFps) % NumFps; break;
	case EAct::Mouse: OptMouse = FMath::Clamp(OptMouse + 0.25f * Dir, 0.25f, 8.f); break;
	case EAct::Torch: OptTorch = FMath::Clamp(OptTorch + 0.1f * Dir, 0.1f, 8.f); break;
	case EAct::AutoDetect:
		if (UGameUserSettings* S = GUS())
		{
			// Leistungstest der Engine; das Ergebnis wird sofort angewendet und gespeichert
			S->RunHardwareBenchmark();
			S->ApplyHardwareBenchmarkResults();
			const int32 Q = S->GetOverallScalabilityLevel();
			OptQuality = FMath::Clamp(Q < 0 ? 2 : Q, 0, 4);
			ShowMessage(FString::Printf(TEXT("Empfohlene Grafikqualität: %s"), QualityName(OptQuality)));
		}
		break;
	case EAct::ApplyBack:
		ApplySettings();
		OpenMenu(SettingsReturn);
		break;
	case EAct::Cancel: OpenMenu(SettingsReturn); break;
	}
}

void AFzbJobDirector::LoadSettingsFromEngine()
{
	if (UGameUserSettings* S = GUS())
	{
		const int32 Q = S->GetOverallScalabilityLevel();  // -1 = benutzerdefiniert
		OptQuality = Q < 0 ? 3 : FMath::Clamp(Q, 0, 4);
		switch (S->GetFullscreenMode())
		{
		case EWindowMode::Fullscreen: OptWindow = 0; break;
		case EWindowMode::WindowedFullscreen: OptWindow = 1; break;
		default: OptWindow = 2; break;
		}
		bOptVSync = S->IsVSyncEnabled();
		const float Limit = S->GetFrameRateLimit();
		OptFps = NumFps - 1;
		for (int32 i = 0; i < NumFps; ++i)
		{
			if (FpsChoices[i] > 0 && FMath::IsNearlyEqual(Limit, static_cast<float>(FpsChoices[i]), 0.5f)) OptFps = i;
		}

		Resolutions.Reset();
		UKismetSystemLibrary::GetSupportedFullscreenResolutions(Resolutions);
		if (Resolutions.Num() == 0)
		{
			Resolutions = { FIntPoint(1280, 720), FIntPoint(1600, 900), FIntPoint(1920, 1080), FIntPoint(2560, 1440), FIntPoint(3840, 2160) };
		}
		const FIntPoint Cur = S->GetScreenResolution();
		OptRes = Resolutions.IndexOfByKey(Cur);
		if (OptRes == INDEX_NONE) OptRes = Resolutions.Add(Cur);
	}
	if (const AFzbCharacter* C = GetPlayerChar())
	{
		OptMouse = C->GetLookSensitivity();
		OptTorch = C->GetTorchSensitivity();
	}
}

void AFzbJobDirector::ApplySettings()
{
	if (UGameUserSettings* S = GUS())
	{
		S->SetOverallScalabilityLevel(OptQuality);
		S->SetVSyncEnabled(bOptVSync);
		S->SetFrameRateLimit(static_cast<float>(FpsChoices[FMath::Clamp(OptFps, 0, NumFps - 1)]));
		// Fenster und Aufloesung nur im eigenstaendigen Spiel, nicht im Editor-Ansichtsfenster
		if (!GIsEditor)
		{
			S->SetFullscreenMode(ToWindowMode(OptWindow));
			if (Resolutions.IsValidIndex(OptRes)) S->SetScreenResolution(Resolutions[OptRes]);
		}
		S->ApplySettings(false);
		S->SaveSettings();
	}
	if (AFzbCharacter* C = GetPlayerChar())
	{
		C->SetLookSensitivity(OptMouse);
		C->SetTorchSensitivity(OptTorch);
	}
	if (UFzbCompanySubsystem* Co = GetGameInstance() ? GetGameInstance()->GetSubsystem<UFzbCompanySubsystem>() : nullptr)
	{
		if (UFzbSaveGame* Sv = Co->GetSave())
		{
			Sv->MouseSensitivity = OptMouse;
			Sv->TorchSensitivity = OptTorch;
			Co->Save();
		}
	}
	ShowMessage(TEXT("Einstellungen gespeichert."));
}

void AFzbJobDirector::StartNewGame()
{
	if (UFzbCompanySubsystem* Co = GetGameInstance() ? GetGameInstance()->GetSubsystem<UFzbCompanySubsystem>() : nullptr)
	{
		Co->ResetCompany();
		Co->bSkipMainMenuOnce = true;
	}
	// Werkstatt komplett neu aufbauen: dieselbe Karte neu laden
	const FString Map = UWorld::RemovePIEPrefix(GetWorld()->GetPackage()->GetName());
	UGameplayStatics::OpenLevel(this, FName(*Map));
}
