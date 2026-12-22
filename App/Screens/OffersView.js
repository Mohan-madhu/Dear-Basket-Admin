import React, { useState, useCallback, useEffect, useRef } from "react";
import {
    View,
    Text,
    TouchableOpacity,
    ScrollView,
    StatusBar,
    useWindowDimensions,
    ActivityIndicator,
    Modal,
    TouchableWithoutFeedback,
    StyleSheet,
    RefreshControl,
} from "react-native";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import { API } from "../../App_Utils/Services/APIService";
import Toaster from "../../App_Utils/Services/ToastService";
import { MaterialIcons, Feather } from '@expo/vector-icons';
import OfferScreenHeader from "../../App_Utils/UI/OfferScreenHeader";
import { offerIsActive, formatOfferDate } from "../../App_Utils/Utils/offerPresentation";

const ViewOffersPage = () => {
    const { height } = useWindowDimensions();
    const [offers, setOffers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [showModal, setShowModal] = useState(false);
    const [selectedOffer, setSelectedOffer] = useState(null);
    const navigation = useNavigation();
    const mountedRef = useRef(false);
    const inFlightFetchRef = useRef(null);

    useEffect(() => {
        mountedRef.current = true;
        return () => {
            mountedRef.current = false;
        };
    }, []);

    const fetchOffers = useCallback((forceFresh = false) => {
        // A focus event and pull-to-refresh can happen together (especially when
        // returning from OfferCreate). Share the request rather than issuing two
        // GETs and allowing the slower response to win.
        if (inFlightFetchRef.current) {
            return inFlightFetchRef.current;
        }

        const request = (async () => {
            try {
                const getOffers = forceFresh && API.GET_FRESH ? API.GET_FRESH : API.GET;
                const res = await getOffers("Offers");
                if (mountedRef.current && res && res.Response) {
                    setOffers(Array.isArray(res.Response) ? res.Response : []);
                }
            } catch (error) {
                if (mountedRef.current) {
                    Toaster.errortop("Failed to fetch offers");
                }
            } finally {
                if (mountedRef.current) {
                    setLoading(false);
                    setRefreshing(false);
                }
                if (inFlightFetchRef.current === request) {
                    inFlightFetchRef.current = null;
                }
            }
        })();

        inFlightFetchRef.current = request;
        return request;
    }, []);

    const handleRefresh = async () => {
        setRefreshing(true);
        await fetchOffers(true);
    };

    useFocusEffect(
        useCallback(() => {
            fetchOffers(true);
        }, [fetchOffers])
    );

    const renderOfferItem = (offer) => (
        <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={`View offer ${offer.offertitle || "details"}`}
            onPress={() => {
                setSelectedOffer(offer);
                setShowModal(true);
            }}
            style={[
                styles.offerCard,
                {
                    borderLeftWidth: 5,
                    borderLeftColor: offerIsActive(offer.isactive) ? '#10B981' : '#EF4444'
                }
            ]}
        >
            <View style={styles.cardHeader}>
                <Text style={styles.offerTitle}>{offer.offertitle}</Text>
                <View style={styles.statusBadge}>
                    <Text style={[styles.statusText, { color: offerIsActive(offer.isactive) ? '#10B981' : '#EF4444' }]}>
                        {offerIsActive(offer.isactive) ? 'Active' : 'Inactive'}
                    </Text>
                </View>
            </View>

            <Text style={styles.offerDescription} numberOfLines={2}>
                {offer.offerdescription || 'No description provided'}
            </Text>

            <View style={styles.cardFooter}>
                <View style={styles.dateContainer}>
                    <Feather name="calendar" size={14} color="#6B7280" />
                    <Text style={styles.dateText}>
                        {formatOfferDate(offer.startdate)} - {formatOfferDate(offer.enddate)}
                    </Text>
                </View>

                <View style={styles.offerValueContainer}>
                    <Text className="text-sm font-semibold" style={styles.offerValueText}>
                        {offer.offertype === 'Discount' ? `${offer.offervalue}% OFF` :
                            offer.offertype === 'Free Shipping' ? 'FREE SHIPPING' :
                                offer.offertype === 'BOGO' ? 'BUY 1 GET 1' :
                                    '₹' + offer.offervalue + (offer.offertype === 'Cashback' ? ' CASHBACK' : '')}
                    </Text>
                </View>
            </View>
        </TouchableOpacity>
    );

    const closeModal = () => {
        setShowModal(false);
        setSelectedOffer(null);
    };

    return (
        <>
            <StatusBar barStyle="dark-content" backgroundColor="#ffffff" />
            <View style={{ flex: 1, backgroundColor: '#f8fafc' }}>
                <OfferScreenHeader
                    title="Product Offers"
                    subtitle={loading ? 'Loading offers…' : `${offers.length} offers · pull down to refresh`}
                    onCreate={() => navigation.navigate('OfferCreateScreen')}
                />
                <ScrollView
                    style={{ flex: 1 }}
                    contentContainerStyle={styles.scrollContainer}
                    showsVerticalScrollIndicator={false}
                    refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} colors={["#2563eb"]} tintColor="#2563eb" />}
                >
    {loading ? (
        <ActivityIndicator size="large" color="#4C51BF" style={styles.loader} />
    ) : offers.length === 0 ? (
        <View style={styles.emptyState}>
            <MaterialIcons name="discount" size={60} color="#9CA3AF" />
            <Text style={styles.emptyText}>No offers available</Text>
            <TouchableOpacity
                style={styles.createButton}
                onPress={() => navigation.navigate('OfferCreateScreen')}
            >
                <Text style={styles.createButtonText}>Create New Offer</Text>
            </TouchableOpacity>
        </View>
    ) : (
        offers.map((offer, index) => (
            <View key={offer.offerid || offer.transid || index}>
                {renderOfferItem(offer)}
            </View>
        ))
    )}
</ScrollView>
                {/* Offer Details Modal */}
                <Modal
                    visible={showModal}
                    transparent={true}
                    animationType="fade"
                    onRequestClose={closeModal}
                >
                    <TouchableWithoutFeedback onPress={closeModal}>
                        <View style={styles.modalOverlay}>
                            <TouchableWithoutFeedback>
                                <View style={[styles.modalContent, { maxHeight: height * 0.85 }]}>
                                    {selectedOffer && (
                                        <>
                                            <View style={styles.modalHeader}>
                                                <Text style={styles.modalTitle}>{selectedOffer.offertitle}</Text>
                                                <View style={[
                                                    styles.modalStatus,
                                                    { backgroundColor: offerIsActive(selectedOffer.isactive) ? '#ECFDF5' : '#FEF2F2' }
                                                ]}>
                                                    <Text style={[
                                                        styles.modalStatusText,
                                                        { color: offerIsActive(selectedOffer.isactive) ? '#10B981' : '#EF4444' }
                                                    ]}>
                                                        {offerIsActive(selectedOffer.isactive) ? 'ACTIVE' : 'INACTIVE'}
                                                    </Text>
                                                </View>
                                            </View>

                                            <ScrollView style={[styles.modalScroll, { maxHeight: height * 0.5 }]} showsVerticalScrollIndicator={false}>
                                                <View style={styles.detailRow}>
                                                    <Feather name="type" size={20} color="#6B7280" />
                                                    <Text style={styles.detailLabel}>Offer Type:</Text>
                                                    <Text style={styles.detailValue}>{selectedOffer.offertype}</Text>
                                                </View>

                                                <View style={styles.detailRow}>
                                                    <Feather name="percent" size={20} color="#6B7280" />
                                                    <Text style={styles.detailLabel}>Offer Value:</Text>
                                                    <Text style={styles.detailValue}>
                                                        {selectedOffer.offertype === 'Discount' ? `${selectedOffer.offervalue}%` :
                                                            selectedOffer.offertype === 'Free Shipping' ? 'FREE' :
                                                                selectedOffer.offertype === 'BOGO' ? 'BUY 1 GET 1' :
                                                                    '₹' + selectedOffer.offervalue}
                                                    </Text>
                                                </View>

                                                {selectedOffer.minordervalue > 0 && (
                                                    <View style={styles.detailRow}>
                                                        <Feather name="shopping-bag" size={20} color="#6B7280" />
                                                        <Text style={styles.detailLabel}>Min. Order:</Text>
                                                        <Text style={styles.detailValue}>₹{selectedOffer.minordervalue}</Text>
                                                    </View>
                                                )}

                                                {selectedOffer.maxdiscountamount > 0 && (
                                                    <View style={styles.detailRow}>
                                                        <Feather name="award" size={20} color="#6B7280" />
                                                        <Text style={styles.detailLabel}>Max Discount:</Text>
                                                        <Text style={styles.detailValue}>₹{selectedOffer.maxdiscountamount}</Text>
                                                    </View>
                                                )}

                                                <View style={styles.detailRow}>
                                                    <Feather name="calendar" size={20} color="#6B7280" />
                                                    <Text style={styles.detailLabel}>Start Date:</Text>
                                                    <Text style={styles.detailValue}>
                                                         {formatOfferDate(selectedOffer.startdate)}
                                                    </Text>
                                                </View>

                                                <View style={styles.detailRow}>
                                                    <Feather name="calendar" size={20} color="#6B7280" />
                                                    <Text style={styles.detailLabel}>End Date:</Text>
                                                    <Text style={styles.detailValue}>
                                                         {formatOfferDate(selectedOffer.enddate)}
                                                    </Text>
                                                </View>

                                                <View style={styles.detailRow}>
                                                    <Feather name="hash" size={20} color="#6B7280" />
                                                    <Text style={styles.detailLabel}>Usage Limit:</Text>
                                                    <Text style={styles.detailValue}>
                                                        {selectedOffer.usagelimit || 'Unlimited'}
                                                    </Text>
                                                </View>

                                                <View style={styles.detailRow}>
                                                    <Feather name="hash" size={20} color="#6B7280" />
                                                    <Text style={styles.detailLabel}>Usage Count:</Text>
                                                    <Text style={styles.detailValue}>
                                                        {selectedOffer.usagecount}
                                                    </Text>
                                                </View>

                                                <View style={styles.descriptionContainer}>
                                                    <Text style={styles.descriptionLabel}>Description:</Text>
                                                    <Text style={styles.descriptionText}>
                                                        {selectedOffer.offerdescription || 'No description provided'}
                                                    </Text>
                                                </View>
                                            </ScrollView>

                                            <View style={styles.modalButtons}>
                                                <TouchableOpacity
                                                    style={styles.closeButton}
                                                    accessibilityRole="button"
                                                    accessibilityLabel="Close offer details"
                                                    accessibilityRole="button"
                                                    accessibilityLabel="Close offer details"
                                                    onPress={closeModal}
                                                >
                                                    <Text style={styles.closeButtonText}>Close</Text>
                                                </TouchableOpacity>
                                            </View>
                                        </>
                                    )}
                                </View>
                            </TouchableWithoutFeedback>
                        </View>
                    </TouchableWithoutFeedback>
                </Modal>
            </View>
        </>
    );
};

const styles = StyleSheet.create({
    scrollContainer: { padding: 16, paddingBottom: 32, flexGrow: 1, width: '100%', maxWidth: 880, alignSelf: 'center' },
    loader: {
        marginTop: 36,
    },
    emptyState: {
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 40,
        paddingHorizontal: 20,
    },
    emptyText: {
        fontSize: 18,
        color: '#6B7280',
        marginTop: 16,
        marginBottom: 24,
    },
    createButton: {
        backgroundColor: '#2563eb',
        paddingVertical: 12,
        paddingHorizontal: 24,
        borderRadius: 8,
    },
    createButtonText: {
        color: 'white',
        fontWeight: 'bold',
    },
    offerCard: {
        backgroundColor: "white",
        borderRadius: 12,
        padding: 16,
        marginBottom: 12,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.05,
        shadowRadius: 4,
        elevation: 2,
    },
    cardHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
        flexWrap: 'wrap',
        gap: 8,
        marginBottom: 8,
    },
    offerTitle: {
        fontSize: 18,
        fontWeight: '600',
        color: '#111827',
        flex: 1,
    },
    statusBadge: {
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 12,
        backgroundColor: '#F3F4F6',
    },
    statusText: {
        fontSize: 12,
        fontWeight: '500',
    },
    offerDescription: {
        fontSize: 14,
        color: '#6B7280',
        marginBottom: 12,
    },
    cardFooter: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 10,
        justifyContent: 'space-between',
        alignItems: 'center',
    },
    dateContainer: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    dateText: {
        fontSize: 12,
        color: '#6B7280',
        marginLeft: 4,
    },
    offerValueContainer: {
        backgroundColor: '#EFF6FF',
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 12,
    },
    offerValueText: {
        fontSize: 13,
        fontWeight: '700',
        color: '#1d4ed8',
    },
    modalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0, 0, 0, 0.5)',
        justifyContent: 'center',
        alignItems: 'center',
        padding: 16,
    },
    modalContent: {
        width: '100%',
        maxWidth: 560,
        backgroundColor: 'white',
        borderRadius: 16,
        padding: 20,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.1,
        shadowRadius: 16,
        elevation: 5,
    },
    modalHeader: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 8,
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 16,
    },
    modalTitle: {
        fontSize: 20,
        fontWeight: 'bold',
        color: '#111827',
        flex: 1,
    },
    modalStatus: {
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 12,
    },
    modalStatusText: {
        fontSize: 12,
        fontWeight: 'bold',
    },
    modalScroll: {
        marginBottom: 16,
    },
    detailRow: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 12,
    },
    detailLabel: {
        fontSize: 14,
        color: '#6B7280',
        marginLeft: 8,
        marginRight: 4,
        width: 90,
    },
    detailValue: {
        fontSize: 14,
        fontWeight: '500',
        color: '#111827',
        flex: 1,
    },
    descriptionContainer: {
        marginTop: 16,
        paddingTop: 16,
        borderTopWidth: 1,
        borderTopColor: '#E5E7EB',
    },
    descriptionLabel: {
        fontSize: 14,
        fontWeight: '500',
        color: '#6B7280',
        marginBottom: 8,
    },
    descriptionText: {
        fontSize: 14,
        color: '#4B5563',
        lineHeight: 20,
    },
    modalButtons: {
        flexDirection: 'row',
        justifyContent: 'flex-end',
    },
    closeButton: {
        backgroundColor: '#2563eb',
        paddingVertical: 10,
        paddingHorizontal: 20,
        borderRadius: 8,
    },
    closeButtonText: {
        color: 'white',
        fontWeight: 'bold',
    },
});

export default ViewOffersPage;
