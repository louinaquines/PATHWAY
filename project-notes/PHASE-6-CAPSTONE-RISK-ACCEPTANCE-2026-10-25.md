# Phase 6 capstone-only decision — October 25, 2026

The owner explicitly approved the recommended capstone-only approach in this chat: “approve this capstone-only approach.”

## Accepted scope

- Build and test a capstone APK and install local container/build tools as needed after capacity checks.
- Accept the recorded unpatched node-forge signature-verification dependency risk for a **synthetic-data capstone demo only**. This is residual-risk acceptance, not a vulnerability fix or real-student security clearance.
- Keep certificate/signature verification enabled. Do not add untrusted signing inputs, publicly expose Metro/emulators, or enable new update/signing workflows as a workaround.
- Keep deployment, paid Claude requests and real-student use disabled. No official manuscript edits. Installation/build permission does not authorize cloud build charges, publishing, or unattended machine restart.

## Evidence and limits

Fresh October25 public metadata: node-forge latest1.4.0; @expo/code-signing-certificates0.0.7 still requires ^1.4.0. The reviewed advisory https://github.com/advisories/GHSA-86w9-cpqp-85rv lists affected versions<=1.4.0 and no patched version. Prior full candidate Metro changes remain isolated until independently justified; no blanket acceptance of arbitrary future vulnerabilities is implied.

The recorded image-size/Metro risk must remain visible if building the unchanged main graph. Use only checked repository assets and synthetic QA files; do not describe node-forge acceptance as acceptance or remediation of all mobile findings. Any further dependency disposition must identify its scope separately.

Capacity check: Windows11Pro64-bit, approximately15.2GiB RAM and83GiB free on C:. Linux and Android build environments were absent from the checked standard locations. Actual environment installation, image build, artifact hashes and native acceptance must be recorded before those gates close.

Real-use release requires a new assessment/decision and the final artifact/hosted gates. The prior512regression and14operations passes are evidence for existing source, not automatic certification of a new APK/container.
