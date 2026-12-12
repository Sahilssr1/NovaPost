import { Suspense } from "react";
import { CreateDesign } from "./CreateDesign";

export const metadata = { title: "Create a design" };

export default function CreatePage() {
  return (
    <Suspense>
      <CreateDesign />
    </Suspense>
  );
}
