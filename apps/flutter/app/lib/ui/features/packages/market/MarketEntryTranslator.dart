// ignore_for_file: file_names

import 'dart:async';
import 'dart:convert';

import 'package:flutter/material.dart';

import '../../../../core/proxy/generated/CoreProxyClients.g.dart';
import '../../../../core/proxy/generated/CoreProxyModels.g.dart' as core_proxy;

/// Returns true when [text] contains a CJK Unified Ideograph (U+4E00..U+9FFF).
///
/// Market entry titles and descriptions are publisher-written, so this is the
/// signal that an entry needs on-display translation rather than a filter:
/// entries are never hidden, they are translated instead.
bool marketTextHasHan(String text) {
  for (final rune in text.runes) {
    if (rune >= 0x4E00 && rune <= 0x9FFF) return true;
  }
  return false;
}

/// Translates market entry text from Chinese to English on demand, using the
/// same configured translation model as the built-in message_translation
/// plugin: the `call_chat_model` tool with function type TRANSLATION.
///
/// The result is cached in memory for the life of the app, keyed by the exact
/// source text, so scrolling a list never re-translates the same title, and
/// at most three model calls run at once so a long list does not flood the
/// model. When no translation model is configured, or a call fails, the
/// original text is cached and returned, so the entry stays visible in
/// Chinese instead of disappearing or showing an error.
class MarketEntryTranslator {
  MarketEntryTranslator._();

  static final Map<String, String> _cache = <String, String>{};
  static final Map<String, Future<String>> _inFlight =
      <String, Future<String>>{};
  static int _activeCalls = 0;
  static const int _maxConcurrentCalls = 3;
  static final List<Completer<void>> _waiters = <Completer<void>>[];

  /// The cached translation for [text], or null when it was never translated.
  static String? cachedTranslation(String text) => _cache[text];

  /// Returns the English translation of [text], or [text] itself when it has
  /// no Chinese characters, no translation model is configured, or the call
  /// fails. Never throws.
  static Future<String> translate(
    GeneratedCoreProxyClients clients,
    String text,
  ) {
    if (!marketTextHasHan(text)) return Future.value(text);
    final cached = _cache[text];
    if (cached != null) return Future.value(cached);
    final inFlight = _inFlight[text];
    if (inFlight != null) return inFlight;
    final future = _translateUncached(clients, text);
    _inFlight[text] = future;
    return future;
  }

  static String _cacheFallback(String text) {
    _cache[text] = text;
    return text;
  }

  static Future<String> _translateUncached(
    GeneratedCoreProxyClients clients,
    String text,
  ) async {
    try {
      await _acquire();
      try {
        final result = await clients.application.aiToolHandler().executeTool(
          tool: core_proxy.CoreOperitToolsToolExecutionManagerAiTool(
            name: 'call_chat_model',
            parameters: <core_proxy.CoreOperitToolsToolExecutionManagerToolParameter>[
              core_proxy.CoreOperitToolsToolExecutionManagerToolParameter(
                name: 'function_type',
                value: 'TRANSLATION',
              ),
              core_proxy.CoreOperitToolsToolExecutionManagerToolParameter(
                name: 'turns',
                value: jsonEncode(<Map<String, Object?>>[
                  <String, Object?>{
                    'kind': 'SYSTEM',
                    'content':
                        'Translate the following app marketplace entry text from Chinese to English. '
                        'Return only the translated text. Preserve product names, brand names, and formatting.',
                    'metadata': <String, Object?>{},
                  },
                  <String, Object?>{
                    'kind': 'USER',
                    'content': text,
                    'metadata': <String, Object?>{'targetLanguage': 'English'},
                  },
                ]),
              ),
              core_proxy.CoreOperitToolsToolExecutionManagerToolParameter(
                name: 'record_token_usage',
                value: 'false',
              ),
              core_proxy.CoreOperitToolsToolExecutionManagerToolParameter(
                name: 'enable_thinking',
                value: 'false',
              ),
            ],
          ),
        );
        if (!result.success) return _cacheFallback(text);
        final value = result.result.value;
        if (value is core_proxy.ChatCallResultData) {
          // A tool call means the model did not return plain translated text.
          if (value.finishReason == 'tool_call') return _cacheFallback(text);
          final translated = value.text.trim();
          if (translated.isEmpty) return _cacheFallback(text);
          _cache[text] = translated;
          return translated;
        }
        return _cacheFallback(text);
      } finally {
        _release();
      }
    } catch (error, stackTrace) {
      debugPrint('Market entry translation failed: $error\n$stackTrace');
      return _cacheFallback(text);
    } finally {
      _inFlight.remove(text);
    }
  }

  static Future<void> _acquire() async {
    while (_activeCalls >= _maxConcurrentCalls) {
      final waiter = Completer<void>();
      _waiters.add(waiter);
      await waiter.future;
    }
    _activeCalls++;
  }

  static void _release() {
    _activeCalls--;
    if (_waiters.isNotEmpty) {
      _waiters.removeAt(0).complete();
    }
  }
}

/// Shows [original] immediately, then swaps in its English translation once
/// [MarketEntryTranslator] returns it. Text without Chinese characters is
/// never sent to the model. When translation is unavailable the original
/// text stays on screen.
class TranslatedMarketText extends StatefulWidget {
  const TranslatedMarketText({
    super.key,
    required this.clients,
    required this.original,
    this.style,
    this.maxLines,
    this.overflow,
    this.softWrap,
    this.textAlign,
  });

  final GeneratedCoreProxyClients clients;
  final String original;
  final TextStyle? style;
  final int? maxLines;
  final TextOverflow? overflow;
  final bool? softWrap;
  final TextAlign? textAlign;

  @override
  State<TranslatedMarketText> createState() => _TranslatedMarketTextState();
}

class _TranslatedMarketTextState extends State<TranslatedMarketText> {
  late String _display =
      MarketEntryTranslator.cachedTranslation(widget.original) ??
      widget.original;
  bool _requested = false;

  @override
  void initState() {
    super.initState();
    _maybeTranslate();
  }

  @override
  void didUpdateWidget(TranslatedMarketText oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.original != oldWidget.original) {
      _display =
          MarketEntryTranslator.cachedTranslation(widget.original) ??
          widget.original;
      _requested = false;
      _maybeTranslate();
    }
  }

  void _maybeTranslate() {
    if (_requested) return;
    if (!marketTextHasHan(widget.original)) return;
    if (MarketEntryTranslator.cachedTranslation(widget.original) != null) {
      return;
    }
    _requested = true;
    scheduleMicrotask(() async {
      final translated = await MarketEntryTranslator.translate(
        widget.clients,
        widget.original,
      );
      if (!mounted) return;
      if (translated != _display) {
        setState(() => _display = translated);
      }
    });
  }

  @override
  Widget build(BuildContext context) {
    return Text(
      _display,
      style: widget.style,
      maxLines: widget.maxLines,
      overflow: widget.overflow,
      softWrap: widget.softWrap,
      textAlign: widget.textAlign,
    );
  }
}
