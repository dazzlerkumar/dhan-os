import pathsConfig from "@/app/config/route-paths";
import PageWrapper from "@/components/layout/page-wrapper";
import UnderConstruction from "@/components/layout/under-construction";

export default function ReportsPage() {
  return (
    <PageWrapper>
      <UnderConstruction
        section="Reports"
        title="Reports are under construction"
        description="Deeper cashflow vs. consumption views, yearly rollups, and clean printable summaries are planned next."
        plannedItems={[
          "Cashflow vs. consumption",
          "Annual category rollup",
          "CSV & print exports",
        ]}
        secondaryHref={pathsConfig.main.transactions}
        secondaryLabel="Open Transactions"
      />
    </PageWrapper>
  );
}
