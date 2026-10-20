"use client";

import { useMemo, useState } from "react";
import { FileUp } from "lucide-react";
import { commitImportBatch, signImportUploads } from "@/app/admin/import-actions";
import { Glyph } from "@/components/Glyph";
import {
  MAX_IMPORT_PHOTO_BYTES,
  previewImport,
  sniffImageBytes,
  type ImportPreviewRow,
} from "@/lib/import-csv";
import { NETWORK_ERROR } from "@/lib/messages";

const CHUNK = 20;

type SummaryLine = { name: string; status: "created" | "skipped" | "failed"; message: string };

async function putSigned(url: string, file: File): Promise<void> {
  const body = new FormData();
  body.append("cacheControl", "3600");
  body.append("", file, file.name);
  const response = await fetch(url, { method: "PUT", body, headers: { "x-upsert": "true" } });
  if (!response.ok) throw new Error("upload");
}

async function putLocal(originalName: string, objectPath: string, file: File): Promise<void> {
  const body = new FormData();
  body.set("file", file);
  body.set("originalName", originalName);
  body.set("objectPath", objectPath);
  const response = await fetch("/api/admin/import-photo", { method: "POST", body });
  const payload = (await response.json()) as { ok?: boolean; message?: string };
  if (!response.ok || !payload.ok) throw new Error(payload.message || "upload");
}

export function ImportPanel() {
  const [csvText, setCsvText] = useState("");
  const [csvName, setCsvName] = useState("");
  const [photos, setPhotos] = useState<File[]>([]);
  const [fileError, setFileError] = useState<string | null>(null);
  const [running, setRunning] = useState(false);
  const [done, setDone] = useState(0);
  const [total, setTotal] = useState(0);
  const [phase, setPhase] = useState("");
  const [summary, setSummary] = useState<SummaryLine[] | null>(null);
  const [runError, setRunError] = useState<string | null>(null);

  const preview = useMemo(() => {
    if (!csvText) return null;
    return previewImport(
      csvText,
      photos.map((photo) => ({ name: photo.name, size: photo.size })),
    );
  }, [csvText, photos]);

  const rows = preview && "rows" in preview ? preview.rows : [];
  const validRows = rows.filter((row) => row.errors.length === 0);

  async function onConfirm() {
    if (!preview || !("rows" in preview) || validRows.length === 0 || running) return;
    setRunning(true);
    setSummary(null);
    setRunError(null);
    const filesByName = new Map(photos.map((photo) => [photo.name.trim().toLowerCase(), photo]));
    const needed = new Map<string, File>();
    for (const row of validRows) {
      const file = filesByName.get(row.image.toLowerCase());
      if (file) needed.set(file.name, file);
    }
    const fileList = [...needed.values()];
    setTotal(fileList.length + validRows.length);
    setDone(0);

    const failedFiles = new Set<string>();
    try {
      for (let index = 0; index < fileList.length; index += CHUNK) {
        const chunk = fileList.slice(index, index + CHUNK);
        setPhase(`Checking photos ${Math.min(index + chunk.length, fileList.length)} of ${fileList.length}`);
        const ready: File[] = [];
        for (const file of chunk) {
          const bytes = new Uint8Array(await file.slice(0, 16).arrayBuffer());
          const sniffed = sniffImageBytes(bytes);
          const extension = file.name.toLowerCase().endsWith(".png")
            ? "png"
            : file.name.toLowerCase().endsWith(".webp")
              ? "webp"
              : file.name.toLowerCase().endsWith(".gif")
                ? "gif"
                : "jpg";
          if (!sniffed || sniffed !== extension) {
            failedFiles.add(file.name.toLowerCase());
            setDone((value) => value + 1);
            continue;
          }
          if (file.size > MAX_IMPORT_PHOTO_BYTES) {
            failedFiles.add(file.name.toLowerCase());
            setDone((value) => value + 1);
            continue;
          }
          ready.push(file);
        }
        if (ready.length === 0) continue;
        setPhase(`Uploading photos ${Math.min(index + chunk.length, fileList.length)} of ${fileList.length}`);
        const signed = await signImportUploads(ready.map((file) => file.name));
        if (!signed.ok) {
          setRunError(signed.message);
          setRunning(false);
          return;
        }
        for (const ticket of signed.uploads) {
          const file = ready.find((item) => item.name === ticket.originalName);
          if (!file) continue;
          try {
            if (signed.mode === "supabase") {
              if (!ticket.signedUrl) throw new Error("missing signed url");
              await putSigned(ticket.signedUrl, file);
            } else {
              await putLocal(ticket.originalName, ticket.objectPath, file);
            }
          } catch {
            failedFiles.add(file.name.toLowerCase());
          }
          setDone((value) => value + 1);
        }
      }

      const outcome: SummaryLine[] = [];
      const pending = validRows.filter((row) => !failedFiles.has(row.image.toLowerCase()));
      for (const row of validRows) {
        if (failedFiles.has(row.image.toLowerCase())) {
          outcome.push({ name: row.name, status: "failed", message: "The photo could not be uploaded." });
          setDone((value) => value + 1);
        }
      }
      for (let index = 0; index < pending.length; index += CHUNK) {
        const chunk = pending.slice(index, index + CHUNK);
        setPhase(`Saving products ${Math.min(index + chunk.length, pending.length)} of ${pending.length}`);
        const saved = await commitImportBatch(
          chunk.map((row) => ({ name: row.name, price: row.price, category: row.category, image: row.image })),
        );
        if (!saved.ok) {
          for (const row of chunk) outcome.push({ name: row.name, status: "failed", message: saved.message });
        } else {
          for (const result of saved.results) {
            outcome.push({ name: result.name, status: result.status, message: result.message });
          }
        }
        setDone((value) => value + chunk.length);
      }
      setSummary(outcome);
      setPhase("Finished");
    } catch {
      setRunError(NETWORK_ERROR);
    } finally {
      setRunning(false);
    }
  }

  const created = summary?.filter((line) => line.status === "created").length ?? 0;
  const skipped = summary?.filter((line) => line.status === "skipped").length ?? 0;
  const failed = summary?.filter((line) => line.status === "failed").length ?? 0;

  return (
    <div className="import-panel">
      <section className="console-panel">
        <h2>CSV file</h2>
        <p className="hint">
          The first row is <code>name,price,category,image</code>. Leave price blank for Ask for price. The image column
          is the photo’s file name, such as <code>ankara.jpg</code>.
        </p>
        <pre className="import-sample">{`name,price,category,image
Ankara tote,8500,Bags,ankara.jpg
Gold necklace,,Jewellery,necklace.png`}</pre>
        <label className="field">
          Choose the CSV
          <input
            type="file"
            accept=".csv,text/csv,text/plain"
            onChange={async (event) => {
              const file = event.target.files?.[0];
              setSummary(null);
              setRunError(null);
              if (!file) {
                setCsvText("");
                setCsvName("");
                return;
              }
              setCsvName(file.name);
              setCsvText(await file.text());
            }}
          />
        </label>
        {csvName ? <p className="hint">Selected: {csvName}</p> : null}
      </section>

      <section className="console-panel">
        <h2>Photos</h2>
        <p className="hint">Choose every photo named in the CSV. You can pick more than 100 at once. Each photo must be under 4 MB.</p>
        <label className="field">
          Choose photos
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif,.jpg,.jpeg,.png,.webp,.gif"
            multiple
            onChange={(event) => {
              const list = [...(event.target.files ?? [])];
              setPhotos(list);
              setFileError(list.length > 1 && new Set(list.map((file) => file.name.toLowerCase())).size !== list.length
                ? "Two chosen photos share a file name. Rename one and choose them again."
                : null);
              setSummary(null);
            }}
          />
        </label>
        <p className="hint">{photos.length === 1 ? "1 photo chosen" : `${photos.length} photos chosen`}</p>
        {fileError ? <p className="alert">{fileError}</p> : null}
      </section>

      {preview && "error" in preview ? <p className="alert">{preview.error}</p> : null}

      {rows.length > 0 ? (
        <section className="console-panel">
          <div className="panel-head">
            <h2>Preview</h2>
            <p className="hint">
              {validRows.length} ready · {rows.length - validRows.length} with errors
            </p>
          </div>
          <div className="import-scroll">
            <table className="import-table">
              <thead>
                <tr>
                  <th>Row</th>
                  <th>Name</th>
                  <th>Price</th>
                  <th>Category</th>
                  <th>Image</th>
                  <th>Check</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <PreviewRow key={`${row.line}-${row.image}`} row={row} />
                ))}
              </tbody>
            </table>
          </div>
          <button className="button" type="button" onClick={() => void onConfirm()} disabled={running || validRows.length === 0 || Boolean(fileError)}>
            <Glyph icon={FileUp} />
            {running ? "Importing..." : `Confirm ${validRows.length} product${validRows.length === 1 ? "" : "s"}`}
          </button>
        </section>
      ) : null}

      {running || summary ? (
        <section className="console-panel">
          <h2>Progress</h2>
          <p className="hint">{phase || "Waiting"}</p>
          <progress className="import-progress" value={done} max={Math.max(total, 1)} />
          {summary ? (
            <>
              <p className="status" role="status">
                Created {created}. Already imported {skipped}. Failed {failed}. You can run the same file again. Rows that
                already exist are skipped.
              </p>
              {failed > 0 ? (
                <ul className="import-failures">
                  {summary
                    .filter((line) => line.status === "failed")
                    .map((line, index) => (
                      <li key={`${line.name}-${index}`}>
                        {line.name}: {line.message}
                      </li>
                    ))}
                </ul>
              ) : null}
            </>
          ) : null}
          {runError ? <p className="alert">{runError}</p> : null}
        </section>
      ) : null}
    </div>
  );
}

function PreviewRow({ row }: { row: ImportPreviewRow }) {
  return (
    <tr>
      <td>{row.line}</td>
      <td>{row.name}</td>
      <td>{row.price ? row.price : "Ask for price"}</td>
      <td>{row.category || "Uncategorised"}</td>
      <td>{row.image}</td>
      <td className={row.errors.length > 0 ? "import-error" : ""}>{row.errors.length > 0 ? row.errors.join(" ") : "Ready"}</td>
    </tr>
  );
}
