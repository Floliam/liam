// Prozedurale Werkstattgeraeusche ohne Audio-Assets (Phase 1).
// Lichtbogen: Rauschen mit Knistern. Das Klangbild haengt von der Lichtbogenlaenge ab –
// wie in der Praxis hoert der Schweisser, ob die Spannung passt:
//   passend   -> gleichmaessiges, feines Knistern ("Speckbraten")
//   zu kurz   -> hartes, unregelmaessiges Knallen (Kurzschluesse, Spritzer)
//   zu lang   -> Zischen und Brummen
// Winkelschleifer: hoher Ton (Scheibendrehzahl) plus Rauschen.
// Phase 7 ersetzt das durch aufgenommene Geraeusche (MetaSounds).
#pragma once

#include "CoreMinimal.h"
#include "Components/SynthComponent.h"

#include <atomic>

#include "FzbNoiseSynth.generated.h"

UENUM()
enum class EFzbSynthVoice : uint8
{
	Arc,
	Grinder
};

UCLASS(ClassGroup = (Fzb), meta = (BlueprintSpawnableComponent))
class WERKSTATTSIM_API UFzbNoiseSynthComponent : public USynthComponent
{
	GENERATED_BODY()

public:
	UFzbNoiseSynthComponent(const FObjectInitializer& ObjectInitializer);

	void SetVoice(EFzbSynthVoice InVoice) { Voice.store(static_cast<int32>(InVoice)); }
	/** Lautstaerke 0..1 (0 = still). */
	void SetLevel(float InLevel) { Level.store(FMath::Clamp(InLevel, 0.f, 1.f)); }
	/** Lichtbogen: Spannungsabweichung in V (+ = zu lang, - = zu kurz). */
	void SetArcDeviation(float Volts) { Deviation.store(Volts); }

protected:
	virtual bool Init(int32& SampleRate) override;
	virtual int32 OnGenerateAudio(float* OutAudio, int32 NumSamples) override;

private:
	std::atomic<int32> Voice{0};
	std::atomic<float> Level{0.f};
	std::atomic<float> Deviation{0.f};

	// Nur im Audio-Thread
	int32 Rate = 48000;
	uint32 Seed = 22222;
	float Lp = 0.f, Hp = 0.f, Env = 0.f, Phase = 0.f, Smooth = 0.f;
	float Rand();
};
