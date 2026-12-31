"use client";

import {
  CHARACTER_NAMES,
  CHARACTERS,
  OUTFIT_NAMES,
  OUTFITS,
} from "@/lib/town/character";
import { cn } from "@/lib/utils";
import { useTown } from "../store";

function Choices<T extends string>({
  legend,
  name,
  values,
  names,
  value,
  onChange,
}: {
  legend: string;
  name: string;
  values: readonly T[];
  names: Record<T, string>;
  value: T;
  onChange(value: T): void;
}) {
  return (
    <fieldset className="min-w-0">
      <legend className="mb-2 text-sm font-semibold">{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {values.map((option) => (
          <label
            key={option}
            className={cn(
              "flex min-h-11 cursor-pointer items-center rounded-full border-2 px-4 text-sm font-semibold focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2",
              option === value
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border",
            )}
          >
            <input
              type="radio"
              name={name}
              className="sr-only"
              checked={option === value}
              onChange={() => onChange(option)}
            />
            {names[option]}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export default function CharacterPicker() {
  const look = useTown((state) => state.look);
  const setLook = useTown((state) => state.setLook);
  return (
    <div className="space-y-4">
      <Choices
        legend="Nhân vật"
        name="town-character"
        values={CHARACTERS}
        names={CHARACTER_NAMES}
        value={look.character}
        onChange={(character) => setLook({ ...look, character })}
      />
      <Choices
        legend="Màu áo, khăn"
        name="town-outfit"
        values={OUTFITS}
        names={OUTFIT_NAMES}
        value={look.outfit}
        onChange={(outfit) => setLook({ ...look, outfit })}
      />
    </div>
  );
}
