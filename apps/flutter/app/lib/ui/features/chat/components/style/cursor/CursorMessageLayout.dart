// ignore_for_file: file_names

import 'package:flutter/material.dart';
import '../../../../../theme/OperitTheme.dart';

/// Keeps command-style messages and metadata on the original content column.
class CursorMessageLayout extends StatelessWidget {
  /// Creates a message layout with the configured transcript inset.
  const CursorMessageLayout({
    super.key,
    required this.child,
    this.verticalPadding = 4,
  });

  final Widget child;
  final double verticalPadding;

  /// Applies the configured transcript inset to user and assistant messages.
  @override
  Widget build(BuildContext context) {
    // Side padding comes from the theme settings (default 16dp). Setting it to 0 makes the body text flush with the edge;
    // the inner padding of bubbles and the input box is unaffected.
    final horizontalPadding = OperitTheme.of(
      context,
    ).themePreferenceSnapshot.chatContentHorizontalPadding;
    return Padding(
      padding: EdgeInsets.symmetric(
        horizontal: horizontalPadding,
        vertical: verticalPadding,
      ),
      child: child,
    );
  }
}
