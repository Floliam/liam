// Ablauf eines Auftrags in der Werkstatt: Arbeitsschritte, Stationen, Menues,
// Abnahme durch den Meister und Pruefbericht. Phase 1 fuehrt Auftrag AU-0001.
// Die Schritte haben eine empfohlene Reihenfolge, werden aber nur dort erzwungen,
// wo es physikalisch noetig ist (ohne Material kein Schweissen). Ausgelassene
// Schritte (Schleifen, Heften, Schutzausruestung) wirken sich auf das Ergebnis aus.
#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Actor.h"
#include "Core/FzbTypes.h"
#include "Player/FzbCharacter.h"

#include "FzbJobDirector.generated.h"

class AFzbWorkshopBuilder;
class AFzbWeldFixture;
class AFzbPlate;
class AFzbCharacter;
class APlayerController;

UENUM()
enum class EFzbPanel : uint8
{
	None,
	Intro,
	JobSheet,
	Device,
	Report,
	// Spielmenues (FzbJobDirectorMenu.cpp)
	MainMenu,
	Pause,
	Settings,
	ConfirmNewGame
};

struct FFzbStepInfo
{
	EFzbStep Step = EFzbStep::EnterWorkshop;
	FText Title;
	FText Hint;
	bool bDone = false;
};

/** Pruefbericht in darstellbarer Form. */
struct FFzbReportView
{
	FString Verdict;
	FString Level;
	FString RequiredLevel;
	double OverallScore = 0.0;
	double WeldScore = 0.0, AssemblyScore = 0.0, PrepScore = 0.0, SafetyScore = 0.0, EconomyScore = 0.0;
	double Payment = 0.0, CostTotal = 0.0, CostDirect = 0.0, Profit = 0.0;
	int32 ReputationDelta = 0;
	bool bAccepted = false;
	TArray<FString> Measurements;  // Kennwerte
	TArray<FString> Findings;      // Feststellungen mit Hinweisen
	TArray<FString> CostLines;
};

UCLASS()
class WERKSTATTSIM_API AFzbJobDirector : public AActor
{
	GENERATED_BODY()

public:
	AFzbJobDirector();
	virtual void BeginPlay() override;
	virtual void Tick(float DeltaSeconds) override;

	void Setup(AFzbWorkshopBuilder* InBuilder);

	// --- Interaktion --------------------------------------------------------
	FText GetPromptFor(AActor* Actor) const;
	void Interact(AActor* Actor, AFzbCharacter* Char);
	void HandlePanelInput(APlayerController* PC);
	void ToggleJobSheet(AFzbCharacter* Char);
	void ToggleHelp() { bHelp = !bHelp; }
	bool IsHelpOn() const { return bHelp; }
	void ShowMessage(const FString& Text, float Seconds = 4.f);
	void NotifyAssemblyMeasured() { bAssemblyMeasured = true; }
	void ConfirmPosition(AFzbCharacter* Char);
	void LeaveFixture(AFzbCharacter* Char);
	void FinishTacking(AFzbCharacter* Char);
	AFzbWeldFixture* GetFixture() const;

	// --- Zustand fuer das HUD ----------------------------------------------
	EFzbPanel GetPanel() const { return Panel; }
	const FFzbJobData& GetJob() const { return Job; }
	const FFzbCompanyData& GetCompany() const { return Company; }
	const TArray<FFzbStepInfo>& GetSteps() const { return Steps; }
	int32 GetCurrentStepIndex() const;
	const FString& GetMessage() const { return Message; }
	float GetMessageTime() const { return MessageTime; }
	const TArray<FFzbWelderData>& GetWelders() const { return Welders; }
	int32 GetDeviceIndex() const { return DeviceIndex; }
	bool IsWelderOwned(int32 Index) const;
	double GetMenuWireFeed() const { return MenuWireFeed; }
	double GetMenuVoltage() const;
	double GetMenuCurrent() const;
	double GetMenuGasFlow() const { return MenuGasFlow; }
	double GetMoney() const;
	int32 GetReputation() const;
	FString GetClockText() const;
	double GetElapsedGameMinutes() const;
	bool HasReport() const { return bHasReport; }

	// --- Spielmenues: Hauptmenue, Pause, Einstellungen (FzbJobDirectorMenu.cpp) ---
	void OpenPauseMenu(AFzbCharacter* Char);
	bool IsMenuPanel() const;
	int32 GetMenuIndex() const { return MenuIndex; }
	FString GetMenuTitle() const;
	TArray<FString> GetMenuItems() const;
	FString GetMenuFootnote() const;
	const FFzbReportView& GetReport() const { return Report; }

private:
	void BuildSteps();
	void UpdateSteps();
	void OpenPanel(EFzbPanel InPanel, AFzbCharacter* Char);
	void ClosePanel();
	void EnterFixture(AFzbCharacter* Char, bool bTorch);
	void SpawnMaterial();
	void ApplyDeviceMenu();
	void ClampMenu();
	void BuildReport(AFzbCharacter* Char);
	void StartNewAttempt();
	AFzbCharacter* GetPlayerChar() const;
	void SetStepDone(EFzbStep Step);
	bool IsStepDone(EFzbStep Step) const;

	// Spielmenues
	void HandleMenuInput(APlayerController* PC);
	void ActivateMenuItem(int32 Index, int32 Dir, APlayerController* PC);
	void OpenMenu(EFzbPanel InPanel);
	void UpdateMenuInputMode(APlayerController* PC);
	void LoadSettingsFromEngine();
	void ApplySettings();
	void StartNewGame();
	void InitMenus();
	void TickMenus();
	TArray<uint8> GetMenuActions() const;

	UPROPERTY() TObjectPtr<AFzbWorkshopBuilder> Builder;
	UPROPERTY() TObjectPtr<AFzbPlate> BasePlate;
	UPROPERTY() TObjectPtr<AFzbPlate> WebPlate;

	FFzbJobData Job;
	FFzbCompanyData Company;
	TArray<FFzbWelderData> Welders;
	TArray<FFzbStepInfo> Steps;

	EFzbPanel Panel = EFzbPanel::MainMenu;
	EFzbControlMode ModeBeforePanel = EFzbControlMode::Walk;

	// Menuezustand
	int32 MenuIndex = 0;
	EFzbPanel SettingsReturn = EFzbPanel::MainMenu;
	bool bMenuCursor = false;
	bool bPausedByMenu = false;
	bool bIntroShown = false;
	FVector2D LastMouse = FVector2D(-1.0, -1.0);

	// Einstellungen, bis sie uebernommen werden
	int32 OptQuality = 3;   // 0 Niedrig ... 4 Kino
	int32 OptWindow = 1;    // 0 Vollbild, 1 Randloses Vollbild, 2 Fenster
	int32 OptRes = 0;
	int32 OptFps = 1;       // Index in FpsChoices
	bool bOptVSync = true;
	float OptMouse = 2.f;
	float OptTorch = 1.f;
	TArray<FIntPoint> Resolutions;
	bool bHelp = true;  // Ausbilder-Hilfe: im ersten Auftrag standardmaessig an
	FString Message;
	float MessageTime = 0.f;

	// Geraetemenue
	int32 DeviceIndex = 0;
	double MenuWireFeed = 3.0;
	double MenuVoltageCorr = 0.0;  // Synergie: Korrektur in V
	int32 MenuVoltageStep = 2;     // Stufengeraet
	double MenuGasFlow = 8.0;

	// Fortschritt
	bool bJobRead = false;
	bool bAssemblyMeasured = false;
	bool bPositionConfirmed = false;
	bool bTackingDone = false;
	bool bSeamDone = false;
	bool bHasReport = false;
	double StartTime = -1.0;  // Weltzeit beim Lesen des Auftrags
	double ReportTime = 0.0;
	double MaterialCostEur = 0.0;
	FFzbReportView Report;
};
