export interface PracticeStudent {
  answered: number;
  email: string;
  id: string;
  name: string;
  open: boolean;
  right: number | null;
  submitted: number;
}

// Each student is in one group. Someone trying again after submitting counts as
// submitted: they need no follow-up.
export function groupPractice(students: PracticeStudent[]) {
  return {
    notStarted: students.filter((student) => !student.open && student.submitted === 0),
    submitted: students.filter((student) => student.submitted > 0),
    working: students.filter((student) => student.open && student.submitted === 0),
  };
}
