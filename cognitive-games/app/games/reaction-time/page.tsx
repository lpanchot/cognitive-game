import { GameClient } from "@/components/GameClient";

export default function Page({ searchParams }: { searchParams: { intent?: string } }) {
  return <GameClient slug="reaction-time" initialIntent={searchParams.intent} />;
}
