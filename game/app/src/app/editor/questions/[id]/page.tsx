import { notFound } from "next/navigation";
import { QuestionEditor } from "@/components/editor/QuestionEditor";

export default async function EditorQuestionPage({ params }: { params: Promise<{ id: string }> }) {
  const n = Number((await params).id);
  if (!Number.isSafeInteger(n) || n < 1) notFound();
  return <QuestionEditor id={n} />;
}
