import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:operit2/ui/main/screens/OperitMainScreen.dart';

void main() {
  test('a resume after backgrounding resets the keyboard state', () {
    expect(
      shouldResetKeyboardOnResume(
        wasBackgrounded: true,
        state: AppLifecycleState.resumed,
      ),
      isTrue,
    );
  });

  test('a resume without backgrounding does nothing', () {
    expect(
      shouldResetKeyboardOnResume(
        wasBackgrounded: false,
        state: AppLifecycleState.resumed,
      ),
      isFalse,
    );
  });

  test('non-resume states never reset the keyboard state', () {
    for (final state in AppLifecycleState.values) {
      if (state == AppLifecycleState.resumed) {
        continue;
      }
      expect(
        shouldResetKeyboardOnResume(
          wasBackgrounded: true,
          state: state,
        ),
        isFalse,
        reason: 'state ${state.name} must not trigger a reset',
      );
    }
  });
}
