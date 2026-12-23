// src/features/opportunities/utils/scoring.ts

interface ScorableOpportunity {
  required_skills: string[]
  location: string
  time_slot: string | null
}

interface ScorableVolunteer {
  skills: string[] | null
  location: string
  time_slot: string | null
}

export interface MatchCriterion {
  label: string
  points: number
  match: boolean
}

// المعايير بمكان واحد — النتيجة وصفحة التفاصيل بيقرأوا منها، والمجموع 100
export function getMatchCriteria(
  opportunity: ScorableOpportunity,
  volunteer: ScorableVolunteer
): MatchCriterion[] {
  const volunteerSkills = volunteer.skills ?? []

  return [
    {
      label: 'التخصص يتطابق',
      points: 50,
      match: opportunity.required_skills.some(skill => volunteerSkills.includes(skill)),
    },
    {
      label: 'الموقع يتطابق',
      points: 30,
      match: opportunity.location === volunteer.location,
    },
    {
      // الفرصة المرنة ما بتاخد نقاط توقيت
      label: 'التوقيت يتطابق',
      points: 20,
      match:
        !!opportunity.time_slot &&
        opportunity.time_slot !== 'flexible' &&
        opportunity.time_slot === volunteer.time_slot,
    },
  ]
}

export function scoreOpportunity(
  opportunity: ScorableOpportunity,
  volunteer: ScorableVolunteer
): number {
  return getMatchCriteria(opportunity, volunteer).reduce(
    (total, criterion) => (criterion.match ? total + criterion.points : total),
    0
  )
}
