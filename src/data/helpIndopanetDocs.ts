import { HelpModuleDoc } from './helpIndopanetTypes';
import { HELP_MODULES_1_TO_4 } from './help/helpModules1to4';
import { HELP_MODULES_5_TO_8 } from './help/helpModules5to8';
import { HELP_MODULES_9_TO_11 } from './help/helpModules9to11';

export const HELP_INDOPANET_MODULES: HelpModuleDoc[] = [
  ...HELP_MODULES_1_TO_4,
  ...HELP_MODULES_5_TO_8,
  ...HELP_MODULES_9_TO_11,
];

/**
 * Mencari modul bantuan berdasarkan kecocokan kata kunci di seluruh 4 bagian dokumen:
 * Fungsi Nyata, Langkah & Anotasi Visual Carousel, Bedah Input/Dropdown/Tombol,
 * serta Troubleshooting & Tips Lapangan.
 */
export function filterHelpModules(query: string): HelpModuleDoc[] {
  const q = query.trim().toLowerCase();
  if (!q) return HELP_INDOPANET_MODULES;

  return HELP_INDOPANET_MODULES.filter((mod) => {
    const haystack: string[] = [
      mod.title,
      mod.menuPath,
      mod.shortHook,
      mod.realFunction.whenToOpen,
      mod.realFunction.problemSolved,
      mod.realFunction.finalResult,
      ...mod.tocSubItems,
      ...mod.steps.flatMap((s) => [s.title, s.exactClickAction, s.systemResponse]),
      mod.carousel.title,
      mod.carousel.markerLabel,
      ...mod.carousel.slides.flatMap((sl) => [
        sl.stepBadge,
        sl.alt,
        sl.screenArea,
        sl.caption,
        ...sl.annotations.map((ann) => ann.label),
      ]),
      ...mod.controlGroups.flatMap((grp) => [
        grp.groupTitle,
        grp.groupSubtitle ?? '',
        ...grp.items.flatMap((item) => [
          item.name,
          item.inputType,
          item.status,
          item.realisticExample,
          item.effectIfChangedOrEmpty,
          ...(item.optionsComparison?.flatMap((opt) => [
            opt.optionName,
            opt.meaningAndBehavior,
            opt.whenToChoose,
          ]) ?? []),
        ]),
      ]),
      ...mod.troubleshooting.flatMap((t) => [t.mistake, t.whyItHappens, t.quickFix]),
      ...(mod.fieldTips?.flatMap((ft) => [ft.title, ft.detail]) ?? []),
    ];

    return haystack.some((text) => text.toLowerCase().includes(q));
  });
}
