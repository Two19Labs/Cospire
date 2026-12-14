import { describe, expect, it } from "vitest";

import {
  addField,
  addPage,
  addSection,
  editField,
  emptyForm,
  fieldPlaces,
  moveField,
  readyForStudents,
  removeField,
  removePage,
  removeSection,
  renamePage,
  reorderFields,
  toKey,
  type FieldEdit,
} from "./form-builder";
import type { FormSpec } from "./form-schema";

function unwrap(result: ReturnType<typeof addPage>): FormSpec {
  if (!result.ok) throw new Error(`expected success, got: ${result.message}`);
  return result.spec;
}

describe("toKey", () => {
  it("turns a label into a storable key", () => {
    expect(toKey("Full Name", new Set())).toBe("full_name");
    expect(toKey("Parent / Guardian Name", new Set())).toBe("parent_guardian_name");
    expect(toKey("Percentage / CGPA", new Set())).toBe("percentage_cgpa");
  });

  it("never collides with a key already in the form", () => {
    // Two fields sharing a key would silently overwrite one another's answer.
    const taken = new Set(["board"]);
    expect(toKey("Board", taken)).toBe("board_2");
    taken.add("board_2");
    expect(toKey("Board", taken)).toBe("board_3");
  });

  it("produces something valid from unusable input", () => {
    expect(toKey("???", new Set())).toBe("field");
    expect(toKey("12th Board", new Set())).toBe("f_12th_board");
    expect(toKey("", new Set())).toBe("field");
  });
});

describe("pages", () => {
  it("starts with one page, so a simple round needs no page management", () => {
    expect(emptyForm.steps).toHaveLength(1);
  });

  it("adds and renames pages", () => {
    let spec = unwrap(renamePage(emptyForm, "page_1", "Personal Details"));
    spec = unwrap(addPage(spec, "Academic Details"));
    expect(spec.steps.map((step) => step.title)).toEqual(["Personal Details", "Academic Details"]);
  });

  it("refuses to delete the last page", () => {
    // A form with no pages renders as "nothing to fill in" to the student.
    const result = removePage(emptyForm, "page_1");
    expect(result.ok).toBe(false);
  });

  it("deletes a page once there is more than one", () => {
    const spec = unwrap(addPage(emptyForm, "Second"));
    const after = unwrap(removePage(spec, "page_1"));
    expect(after.steps).toHaveLength(1);
    expect(after.steps[0].title).toBe("Second");
  });

  it("refuses an empty page name", () => {
    expect(addPage(emptyForm, "   ").ok).toBe(false);
  });
});

describe("sections and fields", () => {
  it("builds the shape of the Client's Personal Details page", () => {
    let spec = unwrap(renamePage(emptyForm, "page_1", "Personal Details"));
    spec = unwrap(addField(spec, "page_1", 0, { label: "Full Name", required: true, type: "short_text" }));
    spec = unwrap(addField(spec, "page_1", 0, { label: "Date of Birth", required: true, type: "date" }));
    spec = unwrap(
      addField(spec, "page_1", 0, {
        label: "Gender",
        options: ["Male", "Female", "Other"],
        required: true,
        type: "select",
      }),
    );
    spec = unwrap(addSection(spec, "page_1", "Parent / Guardian Details"));
    spec = unwrap(addField(spec, "page_1", 1, { label: "Parent / Guardian Name", type: "short_text" }));

    expect(spec.steps[0].sections).toHaveLength(2);
    expect(spec.steps[0].sections[0].fields.map((f) => f.key)).toEqual([
      "full_name",
      "date_of_birth",
      "gender",
    ]);
    expect(spec.steps[0].sections[1].title).toBe("Parent / Guardian Details");
    expect(readyForStudents(spec).ready).toBe(true);
  });

  it("refuses a choice question with no options", () => {
    expect(addField(emptyForm, "page_1", 0, { label: "Gender", type: "select" }).ok).toBe(false);
  });

  it("refuses duplicate options", () => {
    const result = addField(emptyForm, "page_1", 0, {
      label: "Results out?",
      options: ["Yes", "Yes"],
      type: "radio",
    });
    expect(result.ok).toBe(false);
  });

  it("refuses an unknown question type", () => {
    expect(addField(emptyForm, "page_1", 0, { label: "Signature", type: "signature" }).ok).toBe(false);
  });

  it("keeps a word limit only on a long answer", () => {
    const good = addField(emptyForm, "page_1", 0, { label: "Essay", type: "long_text", wordLimit: 200 });
    expect(good.ok).toBe(true);
    if (good.ok) expect(good.spec.steps[0].sections[0].fields[0].wordLimit).toBe(200);

    const ignored = addField(emptyForm, "page_1", 0, { label: "Name", type: "short_text", wordLimit: 200 });
    expect(ignored.ok).toBe(true);
    if (ignored.ok) expect(ignored.spec.steps[0].sections[0].fields[0].wordLimit).toBeUndefined();
  });

  it("refuses to delete the last section on a page", () => {
    expect(removeSection(emptyForm, "page_1", 0).ok).toBe(false);
  });

  it("removes a field by key", () => {
    let spec = unwrap(addField(emptyForm, "page_1", 0, { label: "Full Name", type: "short_text" }));
    spec = unwrap(addField(spec, "page_1", 0, { label: "City", type: "short_text" }));
    const after = unwrap(removeField(spec, "full_name"));
    expect(after.steps[0].sections[0].fields.map((f) => f.key)).toEqual(["city"]);
  });
});

describe("moveField", () => {
  function threeFields(): FormSpec {
    let spec = unwrap(addField(emptyForm, "page_1", 0, { label: "One", type: "short_text" }));
    spec = unwrap(addField(spec, "page_1", 0, { label: "Two", type: "short_text" }));
    return unwrap(addField(spec, "page_1", 0, { label: "Three", type: "short_text" }));
  }

  it("moves a question up and down within its section", () => {
    const spec = threeFields();
    const up = unwrap(moveField(spec, "three", "up"));
    expect(up.steps[0].sections[0].fields.map((f) => f.key)).toEqual(["one", "three", "two"]);
    const down = unwrap(moveField(up, "one", "down"));
    expect(down.steps[0].sections[0].fields.map((f) => f.key)).toEqual(["three", "one", "two"]);
  });

  it("refuses to move past either end rather than silently doing nothing", () => {
    const spec = threeFields();
    expect(moveField(spec, "one", "up").ok).toBe(false);
    expect(moveField(spec, "three", "down").ok).toBe(false);
  });

  it("never moves a question into another section", () => {
    // Conflating "up at the top of a section" with "move to the previous
    // section" relocates a question somewhere the admin was not looking.
    let spec = unwrap(addField(emptyForm, "page_1", 0, { label: "One", type: "short_text" }));
    spec = unwrap(addSection(spec, "page_1", "Second"));
    spec = unwrap(addField(spec, "page_1", 1, { label: "Two", type: "short_text" }));
    expect(moveField(spec, "two", "up").ok).toBe(false);
    expect(spec.steps[0].sections[1].fields.map((f) => f.key)).toEqual(["two"]);
  });
});

describe("reorderFields", () => {
  function threeFields(): FormSpec {
    let spec = unwrap(addField(emptyForm, "page_1", 0, { label: "One", type: "short_text" }));
    spec = unwrap(addField(spec, "page_1", 0, { label: "Two", type: "short_text" }));
    return unwrap(addField(spec, "page_1", 0, { label: "Three", type: "short_text" }));
  }
  const keysOf = (spec: FormSpec) => spec.steps[0].sections[0].fields.map((f) => f.key);

  it("puts a section's questions in the order given", () => {
    const after = unwrap(reorderFields(threeFields(), "page_1", 0, ["three", "one", "two"]));
    expect(keysOf(after)).toEqual(["three", "one", "two"]);
  });

  it("keeps each question's own settings when it moves", () => {
    let spec = unwrap(addField(emptyForm, "page_1", 0, { label: "Essay", type: "long_text", wordLimit: 300, required: true }));
    spec = unwrap(addField(spec, "page_1", 0, { label: "City", type: "short_text" }));
    const after = unwrap(reorderFields(spec, "page_1", 0, ["city", "essay"]));
    expect(after.steps[0].sections[0].fields[1]).toMatchObject({ key: "essay", required: true, wordLimit: 300 });
  });

  it("refuses a list that drops, repeats or invents a question", () => {
    // A stale page (someone added a question) or a tampered post must not be
    // allowed to delete a question by leaving it out.
    const spec = threeFields();
    expect(reorderFields(spec, "page_1", 0, ["one", "two"]).ok).toBe(false);
    expect(reorderFields(spec, "page_1", 0, ["one", "one", "two"]).ok).toBe(false);
    expect(reorderFields(spec, "page_1", 0, ["one", "two", "four"]).ok).toBe(false);
    expect(reorderFields(spec, "page_1", 0, ["one", "two", "three", "four"]).ok).toBe(false);
  });

  it("refuses a page or section that is not there", () => {
    const spec = threeFields();
    expect(reorderFields(spec, "page_9", 0, ["one", "two", "three"]).ok).toBe(false);
    expect(reorderFields(spec, "page_1", 3, ["one", "two", "three"]).ok).toBe(false);
  });

  it("never moves a question into another section", () => {
    let spec = unwrap(addField(emptyForm, "page_1", 0, { label: "One", type: "short_text" }));
    spec = unwrap(addSection(spec, "page_1", "Second"));
    spec = unwrap(addField(spec, "page_1", 1, { label: "Two", type: "short_text" }));
    expect(reorderFields(spec, "page_1", 0, ["two", "one"]).ok).toBe(false);
  });

  it("numbers rows by key rank, so a drag does not renumber them", () => {
    // The list can tell a saved reorder from an unsaved one only if a row's id
    // survives being moved.
    expect(fieldPlaces(["three", "one", "two"])).toEqual(["one", "three", "two"]);
    expect(fieldPlaces(["one", "two", "three"])).toEqual(fieldPlaces(["three", "two", "one"]));
  });
});

describe("editField", () => {
  const base: FieldEdit = { helpText: "", label: "Essay", options: [], required: false, wordLimit: null };

  function withEssay(): FormSpec {
    return unwrap(addField(emptyForm, "page_1", 0, { label: "Essay", required: true, type: "long_text", wordLimit: 200 }));
  }
  const first = (spec: FormSpec) => spec.steps[0].sections[0].fields[0];

  it("changes the label but never the key the answers are stored under", () => {
    const after = unwrap(editField(withEssay(), "essay", { ...base, label: "Why this programme?", required: true, wordLimit: 200 }));
    expect(first(after)).toMatchObject({ key: "essay", label: "Why this programme?", type: "long_text" });
  });

  it("sets and clears help text, the word limit and required", () => {
    const set = unwrap(editField(withEssay(), "essay", { ...base, helpText: " Be specific ", required: true, wordLimit: 500 }));
    expect(first(set)).toMatchObject({ helpText: "Be specific", required: true, wordLimit: 500 });

    const cleared = unwrap(editField(set, "essay", base));
    expect(first(cleared).helpText).toBeUndefined();
    expect(first(cleared).required).toBeUndefined();
    expect(first(cleared).wordLimit).toBeUndefined();
  });

  it("refuses a blank label and a word limit that is not a whole number", () => {
    expect(editField(withEssay(), "essay", { ...base, label: "   " }).ok).toBe(false);
    expect(editField(withEssay(), "essay", { ...base, wordLimit: Number.NaN }).ok).toBe(false);
    expect(editField(withEssay(), "essay", { ...base, wordLimit: 0 }).ok).toBe(false);
    expect(editField(withEssay(), "essay", { ...base, wordLimit: 1.5 }).ok).toBe(false);
  });

  it("refuses a question that is not there", () => {
    expect(editField(withEssay(), "missing", base).ok).toBe(false);
  });

  it("leaves what the importer set on the question alone", () => {
    const spec: FormSpec = {
      steps: [
        {
          key: "page_1",
          sections: [{ fields: [{ accept: ["pdf"], key: "cv", label: "Your CV", maxSizeMb: 10, type: "file" }] }],
          title: "Page 1",
        },
      ],
    };
    const after = unwrap(editField(spec, "cv", { ...base, label: "Upload your CV", required: true }));
    expect(first(after)).toMatchObject({ accept: ["pdf"], label: "Upload your CV", maxSizeMb: 10, required: true });
  });

  it("only touches options on a choice question, and keeps them valid", () => {
    const spec = unwrap(addField(emptyForm, "page_1", 0, { label: "Board", options: ["CBSE", "ICSE"], type: "radio" }));
    const edited = unwrap(editField(spec, "board", { ...base, label: "Board", options: ["CBSE", "ICSE", "State"] }));
    expect(first(edited).options).toEqual(["CBSE", "ICSE", "State"]);

    expect(editField(spec, "board", { ...base, label: "Board", options: [] }).ok).toBe(false);
    expect(editField(spec, "board", { ...base, label: "Board", options: ["CBSE", "CBSE"] }).ok).toBe(false);

    // Options sent for a question that takes none are ignored, not stored.
    const text = unwrap(editField(withEssay(), "essay", { ...base, options: ["x"] }));
    expect(first(text).options).toBeUndefined();
  });

  it("refuses to remove an option a conditional section is waiting for", () => {
    let spec = unwrap(addField(emptyForm, "page_1", 0, { label: "Results", options: ["Out", "Awaited"], type: "radio" }));
    spec = unwrap(addSection(spec, "page_1", "12th results"));
    spec.steps[0].sections[1].showWhen = { equals: "Out", field: "results" };
    expect(editField(spec, "results", { ...base, label: "Results", options: ["Awaited", "Declared"] }).ok).toBe(false);
    expect(editField(spec, "results", { ...base, label: "Results", options: ["Out", "Awaited", "Declared"] }).ok).toBe(true);
  });
});

describe("readyForStudents", () => {
  it("is false while a section is still empty, and says why", () => {
    // A half-built form is a normal state to leave overnight, so the builder
    // warns rather than refusing the save. It is only a defect once a student
    // is looking at it.
    const spec = unwrap(addSection(emptyForm, "page_1", "Empty"));
    const verdict = readyForStudents(spec);
    expect(verdict.ready).toBe(false);
    expect(verdict.reason).toContain("at least one field");
  });

  it("is true once every section has a question", () => {
    const spec = unwrap(addField(emptyForm, "page_1", 0, { label: "Name", type: "short_text" }));
    expect(readyForStudents(spec).ready).toBe(true);
  });
});
