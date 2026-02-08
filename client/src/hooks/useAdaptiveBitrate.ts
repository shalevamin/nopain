/**
 * NoPain Cloud Gaming - useAdaptiveBitrate Hook
 * Automatically adjusts video quality based on network conditions
 */

import { useState, useCallback, useRef } from 'react';
import type { QualityPreset, BitrateRequest } from '../types/protocol';

interface NetworkStats {
  rtt: number;
  packetLoss: number;
  framesDropped: number;
  framesDecoded: number;
  bitrate: number;
}

interface AdaptiveBitrateState {
  currentPreset: QualityPreset;
  isAuto: boolean;
  networkQuality: 'excellent' | 'good' | 'fair' | 'poor';
}

interface UseAdaptiveBitrateOptions {
  onBitrateRequest: (request: BitrateRequest) => void;
  initialPreset?: QualityPreset;
}

// Quality thresholds
const THRESHOLDS = {
  // Upgrade thresholds (network must be better than these)
  upgrade: {
    rtt: 30,          // ms
    packetLoss: 0.5,  // %
    dropRate: 1       // % of frames dropped
  },
  // Downgrade thresholds (network worse than these triggers downgrade)
  downgrade: {
    rtt: 100,         // ms
    packetLoss: 2,    // %
    dropRate: 5       // % of frames dropped
  }
};

// Preset order for up/downgrade
const PRESET_ORDER: QualityPreset[] = ['720p30', '720p60', '1080p30', '1080p60', '1440p60'];

export function useAdaptiveBitrate({
  onBitrateRequest,
  initialPreset = '1080p60'
}: UseAdaptiveBitrateOptions) {
  const [state, setState] = useState<AdaptiveBitrateState>({
    currentPreset: initialPreset,
    isAuto: true,
    networkQuality: 'good'
  });

  const statsHistoryRef = useRef<NetworkStats[]>([]);
  const lastAdjustmentRef = useRef<number>(0);
  const stableCountRef = useRef<number>(0);

  // Minimum time between adjustments (seconds)
  const ADJUSTMENT_COOLDOWN = 10;
  // Number of stable samples before upgrading
  const STABLE_SAMPLES_FOR_UPGRADE = 5;

  /**
   * Calculate network quality from stats
   */
  const calculateNetworkQuality = (stats: NetworkStats): 'excellent' | 'good' | 'fair' | 'poor' => {
    const dropRate = stats.framesDecoded > 0 
      ? (stats.framesDropped / stats.framesDecoded) * 100 
      : 0;

    if (stats.rtt < 30 && stats.packetLoss < 0.5 && dropRate < 1) {
      return 'excellent';
    } else if (stats.rtt < 60 && stats.packetLoss < 1 && dropRate < 2) {
      return 'good';
    } else if (stats.rtt < 100 && stats.packetLoss < 2 && dropRate < 5) {
      return 'fair';
    } else {
      return 'poor';
    }
  };

  /**
   * Check if we should downgrade quality
   */
  const shouldDowngrade = (stats: NetworkStats): boolean => {
    const dropRate = stats.framesDecoded > 0 
      ? (stats.framesDropped / stats.framesDecoded) * 100 
      : 0;

    return stats.rtt > THRESHOLDS.downgrade.rtt ||
           stats.packetLoss > THRESHOLDS.downgrade.packetLoss ||
           dropRate > THRESHOLDS.downgrade.dropRate;
  };

  /**
   * Check if we should upgrade quality
   */
  const shouldUpgrade = (avgStats: NetworkStats): boolean => {
    const dropRate = avgStats.framesDecoded > 0 
      ? (avgStats.framesDropped / avgStats.framesDecoded) * 100 
      : 0;

    return avgStats.rtt < THRESHOLDS.upgrade.rtt &&
           avgStats.packetLoss < THRESHOLDS.upgrade.packetLoss &&
           dropRate < THRESHOLDS.upgrade.dropRate;
  };

  /**
   * Get next lower preset
   */
  const getLowerPreset = (current: QualityPreset): QualityPreset | null => {
    const index = PRESET_ORDER.indexOf(current);
    return index > 0 ? PRESET_ORDER[index - 1] : null;
  };

  /**
   * Get next higher preset
   */
  const getHigherPreset = (current: QualityPreset): QualityPreset | null => {
    const index = PRESET_ORDER.indexOf(current);
    return index < PRESET_ORDER.length - 1 ? PRESET_ORDER[index + 1] : null;
  };

  /**
   * Update with new stats
   */
  const updateStats = useCallback((stats: NetworkStats) => {
    if (!state.isAuto) return;

    const now = Date.now() / 1000;
    const timeSinceLastAdjustment = now - lastAdjustmentRef.current;

    // Add to history (keep last 10 samples)
    statsHistoryRef.current.push(stats);
    if (statsHistoryRef.current.length > 10) {
      statsHistoryRef.current.shift();
    }

    // Update network quality display
    const quality = calculateNetworkQuality(stats);
    setState(s => ({ ...s, networkQuality: quality }));

    // Check cooldown
    if (timeSinceLastAdjustment < ADJUSTMENT_COOLDOWN) {
      return;
    }

    // Check for immediate downgrade (network issues)
    if (shouldDowngrade(stats)) {
      const lowerPreset = getLowerPreset(state.currentPreset);
      if (lowerPreset) {
        console.log(`[ABR] Downgrading from ${state.currentPreset} to ${lowerPreset}`);
        setState(s => ({ ...s, currentPreset: lowerPreset }));
        lastAdjustmentRef.current = now;
        stableCountRef.current = 0;
        onBitrateRequest({
          type: 'bitrate_request',
          preset: lowerPreset,
          reason: 'auto_adjust'
        });
      }
      return;
    }

    // Calculate average stats for upgrade decision
    if (statsHistoryRef.current.length >= STABLE_SAMPLES_FOR_UPGRADE) {
      const avgStats: NetworkStats = {
        rtt: 0,
        packetLoss: 0,
        framesDropped: 0,
        framesDecoded: 0,
        bitrate: 0
      };

      for (const s of statsHistoryRef.current) {
        avgStats.rtt += s.rtt;
        avgStats.packetLoss += s.packetLoss;
        avgStats.framesDropped += s.framesDropped;
        avgStats.framesDecoded += s.framesDecoded;
      }

      const count = statsHistoryRef.current.length;
      avgStats.rtt /= count;
      avgStats.packetLoss /= count;

      if (shouldUpgrade(avgStats)) {
        stableCountRef.current++;

        if (stableCountRef.current >= STABLE_SAMPLES_FOR_UPGRADE) {
          const higherPreset = getHigherPreset(state.currentPreset);
          if (higherPreset) {
            console.log(`[ABR] Upgrading from ${state.currentPreset} to ${higherPreset}`);
            setState(s => ({ ...s, currentPreset: higherPreset }));
            lastAdjustmentRef.current = now;
            stableCountRef.current = 0;
            onBitrateRequest({
              type: 'bitrate_request',
              preset: higherPreset,
              reason: 'auto_adjust'
            });
          }
        }
      } else {
        stableCountRef.current = 0;
      }
    }
  }, [state.isAuto, state.currentPreset, onBitrateRequest]);

  /**
   * Manually set quality preset
   */
  const setPreset = useCallback((preset: QualityPreset) => {
    setState(s => ({ ...s, currentPreset: preset }));
    onBitrateRequest({
      type: 'bitrate_request',
      preset,
      reason: 'user_request'
    });
  }, [onBitrateRequest]);

  /**
   * Toggle auto mode
   */
  const toggleAuto = useCallback(() => {
    setState(s => ({ ...s, isAuto: !s.isAuto }));
    stableCountRef.current = 0;
  }, []);

  return {
    ...state,
    updateStats,
    setPreset,
    toggleAuto,
    presets: PRESET_ORDER
  };
}
