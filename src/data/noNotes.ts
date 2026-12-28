export const NO_NOTES = [
  "Ciddi misin?",
  "Bir daha bas, belki düzelir.",
  "Tamam, şaka yaptığını varsayıyorum.",
  "Bu tuş bozuk galiba.",
  "Böyle kaçamazsın.",
  "Hâlâ mı?",
  "İyi düşün, sonra pişman olma.",
  "Kısa kesip evet desen?",
  "Bunu da mı deniyorsun?",
  "Bak gözler de seni izliyor.",
  "Peki, beklerim.",
  "Sen basmaya devam et, ben soruyu unutmam.",
  "Saydım, epey oldu aslında.",
  "Israrcı olduğunu biliyordum.",
  "Acelem yok, biraz daha dururum.",
] as const;

export const NO_FINAL_NOTE = "Tamam, düğmeyi durdurdum. Soru hâlâ burada.";
export const NO_FINAL_SUBNOTE = "Acele ettirmiyorum. “Evet” de kaçmıyor.";

export const NO_FINAL_THRESHOLD = 20;

const NO_LABELS = [
  "Hayır",
  "Hâlâ hayır",
  "Yine hayır",
  "Hayır ya",
  "Peki, hayır",
  "Yine de hayır",
] as const;

export function getNoLabel(noCount: number, isFinalStage: boolean): string {
  if (isFinalStage) return "Hâlâ hayır";
  if (noCount <= 0) return "Hayır";
  return NO_LABELS[noCount % NO_LABELS.length];
}

export function getNoNote(noCount: number): string {
  if (noCount <= 0) return "";
  if (noCount <= NO_NOTES.length) return NO_NOTES[noCount - 1];
  return NO_NOTES[(noCount - 1) % NO_NOTES.length];
}
