/** Premium human-sounding voice is on when an ElevenLabs key and voice are configured. */
export const premiumVoiceEnabled = () => Boolean(process.env.ELEVENLABS_API_KEY && process.env.ELEVENLABS_VOICE_ID);
