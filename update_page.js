const fs = require('fs');
const code = fs.readFileSync('src/app/page.js', 'utf8');
const returnIndex = code.indexOf('  return (');

const newReturn = `  return (
    <div className="min-h-screen bg-[#0A0A0A] text-zinc-300 font-sans selection:bg-cyan-500/30 flex flex-col">
      {/* Navbar */}
      <nav className="flex items-center justify-between px-6 py-4 border-b border-white/5 bg-[#0A0A0A]/80 backdrop-blur-md sticky top-0 z-50">
        <div className="flex items-center gap-2 text-zinc-100 font-medium tracking-wide">
          <div className="bg-gradient-to-br from-cyan-400 to-emerald-400 p-1.5 rounded-lg text-black">
            <Sparkles size={16} />
          </div>
          Image Magic Pro
        </div>
        <a href="https://github.com/vardhan12178/image-magic-pro" target="_blank" rel="noreferrer" className="text-zinc-500 hover:text-zinc-200 transition-colors">
          <svg viewBox="0 0 24 24" width="20" height="20" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round"><path d="M9 19c-5 1.5-5-2.5-7-3m14 6v-3.87a3.37 3.37 0 0 0-.94-2.61c3.14-.35 6.44-1.54 6.44-7A5.44 5.44 0 0 0 20 4.77 5.07 5.07 0 0 0 19.91 1S18.73.65 16 2.48a13.38 13.38 0 0 0-7 0C6.27.65 5.09 1 5.09 1A5.07 5.07 0 0 0 5 4.77a5.44 5.44 0 0 0-1.5 3.78c0 5.42 3.3 6.61 6.44 7A3.37 3.37 0 0 0 9 18.13V22"></path></svg>
        </a>
      </nav>

      <main className="flex-1 flex flex-col items-center justify-center p-4 sm:p-8 relative">
        {/* Subtle background glow */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[400px] bg-cyan-500/10 blur-[120px] rounded-full pointer-events-none" />

        <div className="w-full max-w-3xl relative z-10">
          <div className="text-center mb-8">
            <h1 className="text-3xl sm:text-4xl font-semibold text-zinc-100 tracking-tight mb-3">
              Image Conversion & Editing
            </h1>
            <p className="text-zinc-500 text-sm sm:text-base">
              A fast, local-first utility for converting image formats and quick screenshot annotations.
            </p>
          </div>

          <div className="bg-[#111111] border border-white/10 rounded-2xl shadow-2xl overflow-hidden flex flex-col">
            {/* Tabs */}
            <div className="flex p-1.5 border-b border-white/5 bg-[#0D0D0D]">
              <button
                onClick={() => setTab("convert")}
                className={clsx(
                  "flex-1 flex items-center justify-center gap-2 py-2.5 text-sm font-medium rounded-xl transition-all",
                  tab === "convert" ? "bg-zinc-800 text-zinc-100 shadow-sm" : "text-zinc-500 hover:text-zinc-300 hover:bg-zinc-800/50"
                )}
              >
                <Layers size={16} />
                Batch Convert
              </button>
              <button
                onClick={() => setTab("paste")}
                className={clsx(
                  "flex-1 flex items-center justify-center gap-2 py-2.5 text-sm font-medium rounded-xl transition-all",
                  tab === "paste" ? "bg-zinc-800 text-zinc-100 shadow-sm" : "text-zinc-500 hover:text-zinc-300 hover:bg-zinc-800/50"
                )}
              >
                <WandSparkles size={16} />
                Screenshot Editor
              </button>
            </div>

            {/* Content */}
            <div className="p-6 sm:p-8 bg-[#111111] min-h-[400px] flex flex-col">
              <AnimatePresence mode="wait">
                {tab === "convert" ? (
                  <motion.div
                    key="convert"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    transition={{ duration: 0.2 }}
                    className="flex-1 flex flex-col"
                  >
                    <div
                      onDragOver={(e) => { e.preventDefault(); setIsDragOver(true); }}
                      onDragLeave={(e) => { e.preventDefault(); setIsDragOver(false); }}
                      onDrop={(e) => {
                        e.preventDefault();
                        setIsDragOver(false);
                        if (e.dataTransfer.files?.length) {
                          setIncomingFiles(e.dataTransfer.files);
                        }
                      }}
                      className={clsx(
                        "relative flex-1 rounded-xl border border-dashed transition-colors flex flex-col items-center justify-center text-center p-8",
                        isDragOver ? "border-cyan-500 bg-cyan-500/5" : "border-white/10 bg-[#161616] hover:border-zinc-500"
                      )}
                    >
                      <input
                        type="file"
                        multiple
                        accept={ACCEPTED_TYPES.join(",")}
                        onChange={(e) => setIncomingFiles(e.target.files)}
                        className="absolute inset-0 cursor-pointer opacity-0"
                      />
                      <div className="mb-4 rounded-full bg-zinc-800 p-4 text-zinc-300">
                        <UploadCloud size={24} />
                      </div>
                      <p className="text-zinc-300 font-medium mb-1">Click to upload or drag and drop</p>
                      <p className="text-zinc-500 text-xs">Supports PNG, JPEG, and WebP formats</p>
                    </div>

                    {files.length > 0 && (
                      <div className="mt-6 space-y-4">
                        <div className="flex items-center justify-between gap-3 bg-[#161616] border border-white/5 rounded-lg w-full p-3">
                          <div className="flex items-center gap-2 text-sm text-zinc-300">
                            <CheckCircle2 size={16} className="text-emerald-400" />
                            {files.length} file(s) selected
                          </div>
                          <button
                            type="button"
                            onClick={clearFiles}
                            className="text-xs font-medium text-red-400 hover:text-red-300 flex items-center gap-1 transition-colors"
                          >
                            <Trash2 size={14} /> Clear
                          </button>
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                          <div className="flex flex-col gap-1.5">
                            <label className="text-xs font-medium text-zinc-400">Target Format</label>
                            <select
                              value={targetFormat}
                              onChange={(e) => setTargetFormat(e.target.value)}
                              className="w-full bg-[#161616] border border-white/10 rounded-lg px-3 py-2.5 text-sm text-zinc-200 focus:outline-none focus:ring-1 focus:ring-cyan-500"
                            >
                              {TARGET_FORMATS.map((fmt) => (
                                <option key={fmt} value={fmt}>{fmt.toUpperCase()}</option>
                              ))}
                            </select>
                          </div>
                          <div className="flex flex-col gap-1.5">
                            <label className="text-xs font-medium text-zinc-400">Optimization</label>
                            <label className="flex items-center gap-2 h-full bg-[#161616] border border-white/10 rounded-lg px-3 py-2 cursor-pointer transition-colors hover:bg-white/5">
                              <input
                                type="checkbox"
                                checked={compress}
                                onChange={(e) => setCompress(e.target.checked)}
                                className="rounded bg-zinc-800 border-white/10 text-cyan-500 focus:ring-cyan-500/30"
                              />
                              <span className="text-sm text-zinc-300">Compress output</span>
                            </label>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={handleConvert}
                          disabled={loading || files.length === 0}
                          className={clsx(
                            "w-full flex items-center justify-center gap-2 py-3 rounded-xl font-medium text-sm transition-all",
                            loading || files.length === 0
                              ? "bg-zinc-800 text-zinc-500 cursor-not-allowed"
                              : "bg-zinc-100 text-black hover:bg-white active:scale-[0.98]"
                          )}
                        >
                          <Download size={16} />
                          {downloadText}
                        </button>
                        
                        {loading && (
                          <div className="h-1.5 w-full bg-zinc-800 rounded-full overflow-hidden">
                            <div 
                              className="h-full bg-cyan-400 transition-all duration-300 ease-out" 
                              style={{ width: \`\${Math.max(1, Math.min(100, progress))}%\` }} 
                            />
                          </div>
                        )}
                      </div>
                    )}
                  </motion.div>
                ) : (
                  <motion.div
                    key="paste"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    transition={{ duration: 0.2 }}
                    className="flex-1 flex flex-col"
                  >
                    {pastedImage ? (
                      <ScreenshotEditor
                        image={pastedImage}
                        name={pastedName}
                        format={pastedFormat}
                        setFormat={setPastedFormat}
                        setName={setPastedName}
                      />
                    ) : (
                      <div className="flex-1 flex flex-col items-center justify-center text-center p-8 bg-[#161616] border border-white/5 rounded-xl">
                        <div className="mb-4 rounded-full bg-zinc-800 p-4 text-zinc-300">
                          <WandSparkles size={24} />
                        </div>
                        <h3 className="text-zinc-100 font-medium mb-2">Ready for Clipboard</h3>
                        <p className="text-zinc-500 text-sm max-w-xs leading-relaxed">
                          Press <kbd className="px-1.5 py-0.5 rounded bg-zinc-800 border border-white/10 text-xs font-mono text-zinc-300">Ctrl+V</kbd> to paste a screenshot and edit it instantly in your browser.
                        </p>
                      </div>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
`;

fs.writeFileSync('src/app/page.js', code.substring(0, returnIndex) + newReturn);
console.log('Successfully updated page.js');
