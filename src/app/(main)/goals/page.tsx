import pathsConfig from "@/app/config/route-paths";
import PageWrapper from "@/components/layout/page-wrapper";
import UnderConstruction from "@/components/layout/under-construction";

export default function GoalsPage() {
  return (
    <PageWrapper>
      <UnderConstruction
        section="Goals"
        title="Goal planning is under construction"
        description="Track inflation-adjusted savings targets mapped to your holdings without altering your monthly cashflow ledger."
        plannedItems={[
          "Target amount & date",
          "Inflation-adjusted corpus",
          "Monthly SIP gap",
        ]}
        secondaryHref={pathsConfig.main.netWorth}
        secondaryLabel="Open Net Worth"
      />
    </PageWrapper>
  );
}
