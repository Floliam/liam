#include "Audio/FzbNoiseSynth.h"

UFzbNoiseSynthComponent::UFzbNoiseSynthComponent(const FObjectInitializer& ObjectInitializer)
	: Super(ObjectInitializer)
{
	NumChannels = 1;
}

bool UFzbNoiseSynthComponent::Init(int32& SampleRate)
{
	NumChannels = 1;
	Rate = SampleRate > 0 ? SampleRate : 48000;
	return true;
}

float UFzbNoiseSynthComponent::Rand()
{
	Seed = Seed * 1664525u + 1013904223u;
	return static_cast<float>((Seed >> 9) & 0x7FFFFF) / static_cast<float>(0x7FFFFF) * 2.f - 1.f;
}

int32 UFzbNoiseSynthComponent::OnGenerateAudio(float* OutAudio, int32 NumSamples)
{
	const float Target = Level.load();
	const float Dev = Deviation.load();
	const bool bArc = Voice.load() == static_cast<int32>(EFzbSynthVoice::Arc);
	const float Dt = 1.f / static_cast<float>(Rate);

	// Knister-Wahrscheinlichkeit je Sample und Klangfarbe aus der Lichtbogenlaenge
	const float Short = FMath::Clamp(-Dev / 3.f, 0.f, 1.f);
	const float Long = FMath::Clamp(Dev / 3.f, 0.f, 1.f);
	const float CrackleRate = bArc ? (90.f + 260.f * Short) : 0.f;   // Ereignisse pro Sekunde
	const float CrackleAmp = 0.6f + 1.4f * Short;
	const float HissAmp = 0.15f + 0.5f * Long;

	for (int32 i = 0; i < NumSamples; ++i)
	{
		Smooth += (Target - Smooth) * 0.0015f;  // weiches Ein-/Ausblenden
		const float N = Rand();
		float S = 0.f;
		if (bArc)
		{
			if (Rand() * 0.5f + 0.5f < CrackleRate * Dt) Env = CrackleAmp * (0.5f + 0.5f * FMath::Abs(Rand()));
			Env *= 0.9965f;
			Lp += (N - Lp) * 0.25f;
			Hp = N - Lp;
			const float Hum = 0.12f * Long * FMath::Sin(Phase);
			Phase += 2.f * UE_PI * 100.f * Dt;
			S = Env * Hp + HissAmp * Lp * 0.6f + Hum;
		}
		else
		{
			Phase += 2.f * UE_PI * 1450.f * Dt;  // Scheibe ca. 11000 1/min, Ton aus Getriebe/Scheibe (Spielwert)
			Lp += (N - Lp) * 0.4f;
			S = 0.35f * FMath::Sin(Phase) + 0.18f * FMath::Sin(Phase * 2.01f) + 0.4f * Lp;
		}
		if (Phase > 2.f * UE_PI) Phase -= 2.f * UE_PI;
		OutAudio[i] = FMath::Clamp(S * Smooth * 0.5f, -1.f, 1.f);
	}
	return NumSamples;
}
