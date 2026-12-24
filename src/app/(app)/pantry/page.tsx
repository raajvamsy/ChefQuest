import { PantryForm } from "./pantry-form";
import { IconLink } from "@/components/ui/button";
import { ArrowLeft } from "lucide-react";

export const metadata = { title: "Cook with what I have" };

export default function Pantry() {
  return (
    <div className="pt-2">
      <IconLink href="/home" label="Back" className="-ml-3"><ArrowLeft size={24} /></IconLink>
      <h1 className="mt-2 text-3xl">What do you have?</h1>
      <p className="mt-2 text-base text-mute">Add 2 or more ingredients. Salt, oil and basic spices are already counted.</p>
      <PantryForm />
    </div>
  );
}
