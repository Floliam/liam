#include "Core/FzbDataSubsystem.h"

#include "JsonObjectConverter.h"
#include "Misc/FileHelper.h"
#include "Misc/Paths.h"
#include "WerkstattSim.h"

template <typename T>
bool UFzbDataSubsystem::LoadArray(const FString& FileName, TArray<T>& Out)
{
	const FString Path = FPaths::Combine(FPaths::ProjectContentDir(), TEXT("Data"), FileName);
	FString Json;
	if (!FFileHelper::LoadFileToString(Json, *Path))
	{
		UE_LOG(LogFzb, Error, TEXT("Spieldaten nicht gefunden: %s"), *Path);
		return false;
	}
	if (!FJsonObjectConverter::JsonArrayStringToUStruct(Json, &Out, 0, 0))
	{
		UE_LOG(LogFzb, Error, TEXT("Spieldaten fehlerhaft: %s"), *Path);
		return false;
	}
	UE_LOG(LogFzb, Log, TEXT("%s: %d Eintraege geladen"), *FileName, Out.Num());
	return true;
}

void UFzbDataSubsystem::Initialize(FSubsystemCollectionBase& Collection)
{
	Super::Initialize(Collection);
	bLoaded = LoadArray(TEXT("welders.json"), Welders);
	bLoaded &= LoadArray(TEXT("materials.json"), Materials);
	bLoaded &= LoadArray(TEXT("companies.json"), Companies);
	bLoaded &= LoadArray(TEXT("jobs.json"), Jobs);
}

const FFzbCompanyData* UFzbDataSubsystem::FindCompany(const FString& Id) const
{
	return Companies.FindByPredicate([&](const FFzbCompanyData& C) { return C.Id == Id; });
}

const FFzbMaterialData* UFzbDataSubsystem::FindMaterial(const FString& Id) const
{
	return Materials.FindByPredicate([&](const FFzbMaterialData& M) { return M.Id == Id; });
}

const FFzbJobData* UFzbDataSubsystem::FindJob(const FString& Id) const
{
	return Jobs.FindByPredicate([&](const FFzbJobData& J) { return J.Id == Id; });
}

FFzbToolRating UFzbDataSubsystem::RateWelder(const FFzbWelderData& W)
{
	// Alle Formeln sind spielintern und offen nachvollziehbar (Dokumentation: docs/SYSTEME.md).
	FFzbToolRating R;
	R.Leistung = FMath::Clamp(static_cast<float>(W.MaxCurrentA / 35.0), 0.f, 10.f);
	R.Zuverlaessigkeit = FMath::Clamp(static_cast<float>(W.DutyCycleAtMaxPct / 6.0), 0.f, 10.f);
	R.Bedienbarkeit = W.bSynergic ? 8.f : (W.VoltageStepV > 0.0 ? 4.f : 6.f);
	R.Wartung = FMath::Clamp(static_cast<float>(W.MaintenanceHoursInterval / 40.0), 0.f, 10.f);
	const float Nutzen = (R.Leistung + R.Zuverlaessigkeit + R.Bedienbarkeit) / 3.f;
	R.PreisLeistung = W.PriceEur > 0.0
		? FMath::Clamp(Nutzen / static_cast<float>(FMath::Sqrt(W.PriceEur / 1000.0)) * 2.f, 0.f, 10.f)
		: 0.f;
	return R;
}
