// ignore_for_file: file_names

sealed class PluginCreationIntent {
  /// Stores the requested plugin development requirement.
  const PluginCreationIntent({required this.requirement});

  final String requirement;

  /// Builds the chat draft for the requested plugin development task.
  String toPrompt();
}

class FreshPluginCreationIntent extends PluginCreationIntent {
  /// Creates a request to develop a new plugin with a stable identity.
  const FreshPluginCreationIntent({required super.requirement});

  /// Builds a creation draft using the current bundled development workflow.
  @override
  String toPrompt() {
    return _buildCreationPrompt(
      taskLine: 'Please use the Operit Plugin Development Kit (PackageBuilder) Skill and the operit_editor package to develop a new sandbox package.',
      packageRuleLine: 'Decide the new sandbox package id first, and do not rename it later.',
      requirement: requirement,
    );
  }
}

class ContinuePluginCreationIntent extends PluginCreationIntent {
  /// Creates a request to continue development of an existing plugin.
  const ContinuePluginCreationIntent({
    required this.runtimePackageId,
    required super.requirement,
  });

  final String runtimePackageId;

  /// Builds a creation draft using the current bundled development workflow.
  @override
  String toPrompt() {
    return _buildCreationPrompt(
      taskLine:
          'Please use the Operit Plugin Development Kit (PackageBuilder) Skill and the operit_editor package to find the original project for sandbox package $runtimePackageId, verify its source code and build configuration, and continue developing and testing on this version. If the source code is missing, say so clearly.',
      packageRuleLine:
          'The current sandbox package id is $runtimePackageId. Keep using the package id and the plugin name; do not rename them, and do not start a new package.',
      requirement: requirement,
    );
  }
}

class MergePluginCreationIntent extends PluginCreationIntent {
  /// Creates a request to merge changes into an existing plugin project.
  const MergePluginCreationIntent({
    required this.runtimePackageId,
    required super.requirement,
  });

  final String runtimePackageId;

  /// Builds a creation draft using the current bundled development workflow.
  @override
  String toPrompt() {
    return _buildCreationPrompt(
      taskLine:
          'Please use the Operit Plugin Development Kit (PackageBuilder) Skill and the operit_editor package to find the original project for sandbox package $runtimePackageId, verify its source code and build configuration, and continue with merge development and testing on this version. If the source code is missing, say so clearly.',
      packageRuleLine:
          'The current sandbox package id is $runtimePackageId. Keep using the package id and the plugin name; do not rename them, and do not start a new package.',
      requirement: requirement,
    );
  }
}

/// Builds a host-aware development prompt without assuming platform paths.
String _buildCreationPrompt({
  required String taskLine,
  required String packageRuleLine,
  required String requirement,
}) {
  return <String>[
    taskLine,
    'First read PackageBuilder/references/PLUGIN_CREATION_WORKFLOW.md and use the current version types shipped with the Skill; use VFS as needed to look up currently installed plugins yourself.',
    'When you need to work with packages, Skills, MCP, logs, or models, call the operit_editor tool in the operit_editor package, passing an args string array to actually run the command; args: [] shows command help. Do not use a natural language query.',
    'Read the real Skill directory via ["skill", "show", "PackageBuilder"], and determine the development root directory the user agreed to use from the terminal host information and actual file access. Do not hardcode platform paths.',
    'When referencing plugins, list the VFS paths /operitapp/data/extensions/device/packages/ and /operitapp/data/extensions/space/packages/ yourself, and check the existing cache at /operitapp/data/cache/toolpkg/ as needed; verify the cache against the installed version, and do not batch-extract toolpkg files.',
    packageRuleLine,
    'New ToolPkgs in Operit2 explicitly declare api_version as 2.0.1; its loading support for 1.0.0 and 1.0.1 is incomplete. Operit1 fully supports 1.0.0 and 1.0.1; those two versions mainly target Android and are the older API form.',
    'Authors targeting 2.0.0 must pay attention to cross-platform compatibility. Almost all public APIs are compatible across platforms, so use the unified APIs for regular features; when you encounter a platform-specific API, state its scope clearly, and consider and verify installation, UI, and core features on other platforms.',
    'Under the development root, create a source directory named after the package id, and copy the Skill types in full to a sibling types directory; the package project references them via ../types. Check the actual paths used by VFS, the terminal, and imports.',
    'Develop TypeScript with the actually available terminal and compiler, and output CommonJS JavaScript; confirm the build result, use the unified host API, and do not write platform branches.',
    'Keep and package the TypeScript source, tsconfig, and final JavaScript. Put the finished product outside the source directory; the ToolPkg manifest is at the archive root.',
    'For install testing, use package import/enable/list/show/exec and log package, and verify the real enabled state; for an update with the same ID, get delete authorization through the process, then re-import. operit_editor returns the actual command result and errors; do not treat a command having been called as success.',
    'When an error occurs, stop and locate it. Deliver the source path, finished product path, install status, and verified results; clearly state any parts that were not tested or published.',
    'Requirements:',
    requirement.trim(),
  ].join('\n');
}
