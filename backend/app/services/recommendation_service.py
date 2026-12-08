from __future__ import annotations

from typing import Dict, List, Optional

from pymongo.database import Database

from app.models.enums import HazardType, RiskLevel
from app.repositories.domain_repos import RecommendationRepository
from app.utils.time_utils import utc_now

RULE_RECOMMENDATIONS: Dict[HazardType, List[str]] = {
    HazardType.FLOOD: [
        "Avoid low-lying roads, underpasses, and active stormwater channels during heavy precipitation.",
        "Disconnect ground-level electrical mains if water approaches residential floors.",
        "Monitor official district disaster management advisories for evacuation notices.",
    ],
    HazardType.LANDSLIDE: [
        "Stay clear of steep embankments, hill cuts, and valley drainage gullies during sustained rain.",
        "Watch for ground cracks, tilted utility poles, or sudden muddy spring discharges.",
        "Follow local emergency authority slope-evacuation orders immediately.",
    ],
    HazardType.CYCLONE: [
        "Secure outdoor objects, reinforce exposed glass openings, and charge emergency power banks.",
        "Remain indoors away from windows during peak wind gusts and avoid coastal shorelines.",
        "Follow official meteorological agency cyclone advisories.",
    ],
    HazardType.EARTHQUAKE: [
        "Drop, Cover, and Hold On during shaking; avoid elevators and exterior glass facades.",
        "Evacuate visibly damaged structures via stairs after shaking stops and expect aftershocks.",
        "Inspect gas and electrical shutoffs before re-occupying structures.",
    ],
    HazardType.WILDFIRE: [
        "Prohibit open burning near dry scrub or forest edges and clear flammable debris around structures.",
        "Use N95/KN95 respiratory protection when smoke elevates ambient PM2.5 levels.",
        "Prepare an evacuation kit and follow forestry and fire department notices.",
    ],
    HazardType.DROUGHT: [
        "Prioritize potable water conservation and limit non-essential municipal water use.",
        "Protect vulnerable residents from heat stress and prolonged dehydration.",
        "Follow local water-board conservation schedules.",
    ],
}

DISCLAIMER = (
    "Preparedness recommendations are documented rule-based guidance only and never replace "
    "official evacuation or emergency instructions from local authorities."
)


class RecommendationService:
    def __init__(self, db: Database) -> None:
        self.repo = RecommendationRepository(db)

    def generate(
        self,
        hazard_type: HazardType,
        risk_level: RiskLevel,
        region: Optional[str] = None,
        audience: str = "general_public",
        persist: bool = True,
    ) -> Dict:
        actions = list(RULE_RECOMMENDATIONS.get(hazard_type, []))
        if risk_level in {RiskLevel.HIGH, RiskLevel.CRITICAL}:
            actions.append(
                f"Elevated ({risk_level.value.upper()}) status: keep emergency contacts, medications, and go-bag accessible."
            )

        records = []
        if persist:
            now = utc_now()
            for idx, act in enumerate(actions):
                doc = self.repo.insert_one(
                    {
                        "hazard_type": hazard_type.value,
                        "risk_level": risk_level.value,
                        "audience": audience,
                        "action": act,
                        "priority": "high" if risk_level in {RiskLevel.HIGH, RiskLevel.CRITICAL} else "standard",
                        "source_reference": f"rule-rec-{hazard_type.value}-v1.{idx + 1}",
                        "created_at": now,
                    }
                )
                records.append(doc)

        return {
            "hazard_type": hazard_type,
            "risk_level": risk_level,
            "region": region,
            "audience": audience,
            "actions": actions,
            "records": records,
            "disclaimer": DISCLAIMER,
            "source_type": "documented_rule_baseline",
        }
