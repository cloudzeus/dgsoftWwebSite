import ClientPage from "./ClientPage";
import AiSkillsProgram from "./AiSkillsProgram";
import db from "../../../data/db.json";
import { PageSeo } from "@/app/components/PageSeo";
import { buildMetadataFor } from "@/lib/seo/metadata";

const programs = ((db as any).euPrograms || []) as Array<{ slug: string; officialUrl?: string }>;

export function generateStaticParams() {
    return programs.map((p) => ({ slug: p.slug }));
}

export const generateMetadata = buildMetadataFor("euProgram");

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
    const { slug } = await params;
    return (
        <>
            <PageSeo type="euProgram" slug={slug} />
            {slug === "ai-skills"
                ? <AiSkillsProgram officialUrl={programs.find((p) => p.slug === slug)?.officialUrl ?? "https://www.espa.gr"} />
                : <ClientPage slug={slug} />}
        </>
    );
}
