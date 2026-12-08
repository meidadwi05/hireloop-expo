export const JOB_CARD_VISIBLE_SKILL_LIMIT = 5;

export function getJobCardSkillDisplay(skills: readonly string[]) {
  const visibleSkills = skills.slice(0, JOB_CARD_VISIBLE_SKILL_LIMIT);
  const hiddenSkillCount = Math.max(0, skills.length - visibleSkills.length);

  return {
    visibleSkills,
    hiddenSkillCount,
    overflowLabel: hiddenSkillCount > 0 ? `+${hiddenSkillCount} lainnya` : null,
  };
}
