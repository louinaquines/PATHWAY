import React, { createContext, forwardRef, useContext, useRef, useState } from 'react';
import { RefreshControl, ScrollView, View } from 'react-native';
import { COLORS } from '../theme';

export const StudentRefreshContext = createContext(null);

// Pull to refresh keeps the content on screen (no skeleton swap, so nothing flickers) and shows the spinner.
const RefreshableScrollView = forwardRef(function RefreshableScrollView({ onRefresh, skeletonVariant, contentContainerStyle, children, ...props }, ref) {
  const context = useContext(StudentRefreshContext);
  const reload = onRefresh || context?.reload;
  const [refreshing, setRefreshing] = useState(false);
  const lock = useRef(false);
  async function refresh() {
    if (!reload || lock.current) return;
    lock.current = true;
    setRefreshing(true);
    try { await reload(); }
    finally { lock.current = false; setRefreshing(false); }
  }
  return <ScrollView {...props} contentContainerStyle={{ flexGrow: 1 }} ref={ref} alwaysBounceVertical
    refreshControl={reload ? <RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={COLORS.primary} colors={[COLORS.primary]} /> : undefined}>
    <View style={contentContainerStyle}>{children}</View>
  </ScrollView>;
});
export default RefreshableScrollView;
