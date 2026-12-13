import Link from "next/link";

import type { SectionView } from "@/features/admin/components/section-views";
import { Icon } from "@/features/auth/components/icon";
import { RoleShell } from "@/features/auth/components/role-shell";
import type { Profile } from "@/features/auth/types";
import {
  SubmitButton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
} from "@/shared/ui";

import { addVideoAction, refreshVideoAction } from "../actions/videos";
import type { VideoPage } from "../queries/list-videos";
import {
  formatDuration,
  videoMessages,
  videosPageSize,
  videoStatusLabels,
  type VideoMessage,
} from "../video";
import { VideoUploadForm } from "./video-upload-form";

// The page heading, shared with the loading skeleton.
export const videosHeading = "Videos";

export const videoViews: SectionView[] = [
  { description: "Every video in the library, with its status.", href: "/admin/videos", key: "list", label: "Videos" },
  { description: "Send a file straight to VdoCipher from this computer.", href: "/admin/videos?view=upload", key: "upload", label: "Upload a video" },
  { description: "Add a video already in VdoCipher by its id.", href: "/admin/videos?view=add", key: "add", label: "Add from VdoCipher" },
];

export function VideosScreen({
  message,
  profile,
  videos,
  view,
}: {
  message: VideoMessage | null;
  profile: Profile;
  videos: VideoPage;
  view: string;
}) {
  const { page, pageCount, rows, total } = videos;
  const notice = message ? videoMessages[message] : null;
  const firstOnPage = total === 0 ? 0 : (page - 1) * videosPageSize + 1;
  const lastOnPage = (page - 1) * videosPageSize + rows.length;

  return (
    <RoleShell
      actions={
        view === "list" ? (
          <>
            <Link className="button button--secondary" href="/admin/videos?view=add">
              Add from VdoCipher
            </Link>
            <Link className="button button--primary" href="/admin/videos?view=upload">
              <Icon name="upload" />
              Upload
            </Link>
          </>
        ) : null
      }
      back={view === "list" ? undefined : { href: "/admin/videos", label: "Videos" }}
      description="Hosted on VdoCipher with a viewer watermark."
      heading={videosHeading}
      profile={profile}
      title="Videos"
    >
      {notice ? (
        <p
          className={`notice ${notice.error ? "notice--error" : "notice--success"}`}
          role={notice.error ? "alert" : undefined}
        >
          {notice.text}
        </p>
      ) : null}

      {view === "list" ? <section className="panel">
        {rows.length === 0 ? (
          <p className="panel-empty">No videos yet. Upload one, or add one from VdoCipher.</p>
        ) : (
          <Table>
            <TableHead>
              <TableRow>
                <TableHeaderCell>Video</TableHeaderCell>
                <TableHeaderCell>Length</TableHeaderCell>
                <TableHeaderCell>Status</TableHeaderCell>
                <TableHeaderCell>Added</TableHeaderCell>
                <TableHeaderCell>
                  <span className="visually-hidden">Actions</span>
                </TableHeaderCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell>
                    <div className="admin-title-cell">
                      <span aria-hidden="true" className="admin-typ admin-typ--video">
                        <Icon name="play" />
                      </span>
                      <div>
                        <strong>{row.title}</strong>
                        <span className="cell-sub">{row.vdocipherId}</span>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>{formatDuration(row.durationSeconds)}</TableCell>
                  <TableCell>
                    <span className={`pill ${row.status === "ready" ? "moss" : "sky"}`}>{videoStatusLabels[row.status]}</span>
                  </TableCell>
                  <TableCell>{row.createdAt.slice(0, 10)}</TableCell>
                  <TableCell className="table__actions">
                    {row.status === "ready" ? (
                      <Link className="title-link" href={`/admin/videos/${row.id}`}>
                        Preview →
                      </Link>
                    ) : (
                      <form action={refreshVideoAction}>
                        <input name="videoId" type="hidden" value={row.id} />
                        <SubmitButton compact pendingLabel="Checking…" variant="secondary">
                          Refresh status
                        </SubmitButton>
                      </form>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}

        {total === 0 ? null : (
          <nav aria-label="Pagination" className="pagination">
            <span className="pagination__count">
              Showing {firstOnPage}-{lastOnPage} of {total} videos
            </span>
            {pageCount > 1 ? (
              <>
                {page > 1 ? (
                  <Link href={`/admin/videos?view=list&page=${page - 1}`} rel="prev">
                    Previous
                  </Link>
                ) : (
                  <span>Previous</span>
                )}
                <span>
                  Page {page} of {pageCount}
                </span>
                {page < pageCount ? (
                  <Link href={`/admin/videos?view=list&page=${page + 1}`} rel="next">
                    Next
                  </Link>
                ) : (
                  <span>Next</span>
                )}
              </>
            ) : null}
          </nav>
        )}
      </section> : null}

      {view === "upload" ? <section className="panel" id="upload">
        <div className="panel__header">
          <div>
            <h2>Upload a video</h2>
            <p className="muted">
              After upload, a video takes a few minutes to process before it plays.
            </p>
          </div>
        </div>
        <VideoUploadForm />
      </section> : null}

      {view === "add" ? <section className="panel" id="add">
        <div className="panel__header">
          <div>
            <h2>Add a video from VdoCipher</h2>
            <p className="muted">
              Paste the video id from the VdoCipher dashboard. Its length and
              status are read from VdoCipher.
            </p>
          </div>
        </div>
        <form action={addVideoAction} className="stack-form">
          <label className="field">
            <span className="field__label">VdoCipher video id</span>
            <input
              className="input"
              maxLength={32}
              minLength={32}
              name="vdocipherId"
              pattern="[0-9a-fA-F]{32}"
              required
              type="text"
            />
          </label>
          <label className="field">
            <span className="field__label">Title (optional; VdoCipher&apos;s title if blank)</span>
            <input className="input" maxLength={200} name="title" type="text" />
          </label>
          <SubmitButton pendingLabel="Adding…">Add video</SubmitButton>
        </form>
      </section> : null}
    </RoleShell>
  );
}
