import { PersonCell } from "@/features/auth/components/person-cell";
import { RoleShell } from "@/features/auth/components/role-shell";
import type { Profile } from "@/features/auth/types";
import { Pager } from "@/features/mentor/components/pager";
import { DeskDrawing, EmptyState, Table, TableBody, TableCell, TableHead, TableHeaderCell, TableRow } from "@/shared/ui";

import type { ClassRatingPage } from "../queries/class-ratings";
import styles from "./class-ratings.module.css";
import { Stars } from "./stars";

export const ratingsTitle = "Class ratings";

const dateFormat = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeZone: "Asia/Kolkata" });

// What students said about their classes, newest first: every rating for an
// admin, their own students' for a mentor.
export function ClassRatingsScreen({ back, path, profile, ratings }: {
  back: { href: string; label: string };
  path: string;
  profile: Profile;
  ratings: ClassRatingPage;
}) {
  return (
    <RoleShell back={back} profile={profile} title={ratingsTitle}>
      {ratings.rows.length === 0 ? (
        <EmptyState art={<DeskDrawing />} description="Students can rate a class once they have watched it. What they say appears here." title="No ratings yet" />
      ) : (
        <>
          <div className="card flush">
            <Table>
              <TableHead>
                <TableRow>
                  <TableHeaderCell>Class</TableHeaderCell>
                  <TableHeaderCell>Rating</TableHeaderCell>
                  <TableHeaderCell>Comment</TableHeaderCell>
                  <TableHeaderCell>Student</TableHeaderCell>
                  <TableHeaderCell>Date</TableHeaderCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {ratings.rows.map((row) => (
                  <TableRow key={`${row.studentEmail}-${row.ratedAt}`}>
                    <TableCell>
                      <strong>{row.classTitle}</strong>
                      <span className="cell-sub">{row.courseTitle}</span>
                    </TableCell>
                    <TableCell><Stars value={row.stars} /></TableCell>
                    <TableCell>{row.comment ? <span className={styles.comment}>{row.comment}</span> : <span className="muted">No comment</span>}</TableCell>
                    <TableCell><PersonCell email={row.studentEmail} name={row.studentName} /></TableCell>
                    <TableCell>{dateFormat.format(new Date(row.ratedAt))}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <Pager href={(page) => `${path}?page=${page}`} page={ratings.page} pageCount={ratings.pageCount} />
        </>
      )}
    </RoleShell>
  );
}
