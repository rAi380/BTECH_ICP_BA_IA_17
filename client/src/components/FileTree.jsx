export default function FileTree() {
  return (
    <div className="file-tree-empty" role="status">
      <span className="file-tree-icon" aria-hidden="true">
        {"{ }"}
      </span>
      <div>
        <strong>File preview not connected</strong>
        <p>The dependency resolver API is needed to show a real project file tree.</p>
      </div>
    </div>
  );
}
