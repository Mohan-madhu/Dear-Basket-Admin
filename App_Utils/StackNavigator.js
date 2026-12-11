import React from "react";
import { createNativeStackNavigator } from "@react-navigation/native-stack";

import "../global.css";
import Splash from "../App/Screens/Common/Splash";
import Login from "../App/Screens/Common/Login";
import ForgotPassword from "../App/Screens/Common/ForgotPassword";
import UserDashboard from "../App/Screens/UserDashboard";
import PartnerDashboard from "../App/Screens/PartnerDashboard";
import AdminDashboard from "../App/Screens/AdminDashboard";
import BottomTabNavigator from "./BottomTabNavigator";
import SidebarScreen from "../App/Screens/SideBarForHomeScreen";
import ProductScreen from "../App/Components/ProductScreen";
import NewProduct from "../App/Screens/NewProduct";
import NewUser from "../App/Screens/NewUser";
import SignUp from "../App/Screens/SignUp";
import DailyMilkRegistrationScreen from "../App/Screens/DailyMilkRegistrationScreen";
import QR_Popup from "../App/Components/QR_PopupComponent";
import EachOrderDetails from "../App/Components/EachOrderDetails";
import AdminDashboardScreen from "../App/Screens/AdminDashboardScreen";
import DailyMilkRegistrationApprovalScreen from "../App/Screens/DailyMilkRegistrationApprovalScreen";
import ManageDailyMilkRegistrationScreen from "../App/Screens/ManageDailyMilkRegistrationScreen";
import ManageUsersScreen from "../App/Screens/ManageUsersScreen";
import PartnerUserMappingScreen from "../App/Screens/PartnerUserMappingScreen";
import ViewPartnerUserMappingScreen from "../App/Screens/ViewPartnerUserMappingScreen";
import ViewDailyMilkUsers from "../App/Screens/ViewDailyMilkUsers";
import ViewFastDeliveryOrdersScreen from "../App/Screens/ViewFastDeliveryOrdersScreen";
import ViewDailyMilkDeliveryOrdersScreen from "../App/Screens/ViewDailyMilkDeliveryOrdersScreen";
import ViewCartScreen from "../App/Screens/ViewCartScreen";
import Products_New_Screen from "../App/Screens/Products_New_Screen";
import Products_List_Screen from "../App/Screens/Products_List_Screen";
import OfferCreationPage from "../App/Screens/OfferCreate";
import ViewOffersPage from "../App/Screens/OffersView";
import ProductViewMain from "../App/Screens/ProductView";
import ProductAndVariantScreen from "../App/Screens/ProductAndVariantViewScreen";
import VariantEditScreen from "../App/Screens/ProductVariantEditScreen";
import MyOrdersScreen from "../App/Screens/UserOrdersScreen";
import RaiseTicketScreen from "../App/Screens/RaiseTicketScreen";
import DailyMilk_AccountsManage from "../App/Screens/DailyMilk_AccountsManage";
import DailyMilkStatus from "../App/Components/DailyMilkStatus";
import DailyMilkStatusScreen from "../App/Screens/DailyMilkStatusScreen_Admin";
import FavoritesScreen from "../App/Screens/FavouritesScreen";
import DailyMilkPayment from "../App/Screens/DailyMilkPayment";
import DailyMilkBirthdayList from "../App/Screens/DailyMilkBirthdayList";
import DailyMilk_User_AccountsManage from "../App/Screens/DailyMilk_User_AccountsManage";
import PregnancyApplication from "../App/Screens/PregnancyApplication";
import PregnancyApplications from "../App/Screens/PregnancyApplications";
import ApplicationDetails from "../App/Screens/ApplicationDetails";
import AdminPregnancyApproval from "../App/Screens/AdminPregnancyApproval";
import DailyMilkBooking from "../App/Screens/DailyMilkUserBooking30Days_Renewal";
import DailyMilkActiveBookings from "../App/Screens/DailyMilkActiveBookings";
import PartnerLanding from "../App/Screens/PartnerLanding";
import ViewPartnerOrderScreen from "../App/Screens/ViewPartnerOrderScreen";
import GroceryOrdersDashboard from "../App/Screens/GroceryOrdersDashboard";
import FastDeliveryPartnerPayoutDashboard from "../App/Screens/FastDeliveryPartnerPayoutDashboard";
import FastDeliveryPartnerPaymentApprovalScreen from "../App/Screens/FastDeliveryPartnerPaymentApprovalScreen";
import DailyMilk_Dashboard_Admin from "../App/Screens/DailyMilk_Dashboard_Admin";
import ProductReturnAdminScreen from "../App/Screens/ProductReturnAdminScreen";
import UserDetailsUpdateScreen from "../App/Screens/UserDetailsUpdateScreen";
import DailyMilkProductsManageScreen from "../App/Screens/DailyMilkProductsManageScreen";
import AddKitchenPartnerScreen from "../App/Screens/AddKitchenPartnerScreen";
import ManageKitchenPartnersScreen from "../App/Screens/ManageKitchenPartnersScreen";
import EditKitchenScreen from "../App/Screens/EditKitchenScreen";
import DearKitchenDetailScreen from "../App/Screens/DearKitchen/DearKitchenDetailScreen";
import DearKitchenCheckoutScreen from "../App/Screens/DearKitchen/DearKitchenCheckoutScreen";
import DailyMilkComplaintChatScreen from "../App/Screens/DailyMilkComplaint/DailyMilkComplaintChatScreen";
import DailyMilkComplaintAdminInboxScreen from "../App/Screens/DailyMilkComplaint/DailyMilkComplaintAdminInboxScreen";
import PartnerApplicationApprovalScreen from "../App/Screens/PartnerApplicationApprovalScreen";
import AdminFeatureSettingsScreen from "../App/Screens/AdminFeatureSettingsScreen";
import DailyMilkCancellationRequestsScreen from "../App/Screens/DailyMilkCancellationRequestsScreen";
import { withAdminRoleGuard } from "./Navigation/AdminRoleGuard";

const AdminDashboardScreenGuarded = withAdminRoleGuard(AdminDashboardScreen);
const AdminDashboardGuarded = withAdminRoleGuard(AdminDashboard);
const NewUserGuarded = withAdminRoleGuard(NewUser);
const NewProductGuarded = withAdminRoleGuard(NewProduct);
const ManageUsersScreenGuarded = withAdminRoleGuard(ManageUsersScreen);
const PartnerApplicationApprovalScreenGuarded = withAdminRoleGuard(PartnerApplicationApprovalScreen);
const AdminFeatureSettingsScreenGuarded = withAdminRoleGuard(AdminFeatureSettingsScreen);
const DailyMilkCancellationRequestsScreenGuarded = withAdminRoleGuard(DailyMilkCancellationRequestsScreen);
const PartnerUserMappingScreenGuarded = withAdminRoleGuard(PartnerUserMappingScreen);
const ViewPartnerUserMappingScreenGuarded = withAdminRoleGuard(ViewPartnerUserMappingScreen);
const ViewPartnerOrderScreenGuarded = withAdminRoleGuard(ViewPartnerOrderScreen);
const DailyMilkRegistrationApprovalScreenGuarded = withAdminRoleGuard(DailyMilkRegistrationApprovalScreen);
const ManageDailyMilkRegistrationScreenGuarded = withAdminRoleGuard(ManageDailyMilkRegistrationScreen);
const ViewDailyMilkUsersGuarded = withAdminRoleGuard(ViewDailyMilkUsers);
const OfferCreationPageGuarded = withAdminRoleGuard(OfferCreationPage);
const ViewOffersPageGuarded = withAdminRoleGuard(ViewOffersPage);
const VariantEditScreenGuarded = withAdminRoleGuard(VariantEditScreen);
const ProductsNewScreenGuarded = withAdminRoleGuard(Products_New_Screen);
const ProductsListScreenGuarded = withAdminRoleGuard(Products_List_Screen);
const ProductViewMainGuarded = withAdminRoleGuard(ProductViewMain);
const DailyMilkAccountsManageGuarded = withAdminRoleGuard(DailyMilk_AccountsManage);
const DailyMilkUserAccountsManageGuarded = withAdminRoleGuard(DailyMilk_User_AccountsManage);
const DailyMilkStatusScreenGuarded = withAdminRoleGuard(DailyMilkStatusScreen);
const DailyMilkBirthdayListGuarded = withAdminRoleGuard(DailyMilkBirthdayList);
const AdminPregnancyApprovalGuarded = withAdminRoleGuard(AdminPregnancyApproval);
const GroceryOrdersDashboardGuarded = withAdminRoleGuard(GroceryOrdersDashboard);
const FastDeliveryPartnerPayoutDashboardGuarded = withAdminRoleGuard(FastDeliveryPartnerPayoutDashboard);
const FastDeliveryPartnerPaymentApprovalScreenGuarded = withAdminRoleGuard(FastDeliveryPartnerPaymentApprovalScreen);
const ProductReturnAdminScreenGuarded = withAdminRoleGuard(ProductReturnAdminScreen);
const DailyMilkDashboardAdminGuarded = withAdminRoleGuard(DailyMilk_Dashboard_Admin);
const DailyMilkProductsManageScreenGuarded = withAdminRoleGuard(DailyMilkProductsManageScreen);
const AddKitchenPartnerScreenGuarded = withAdminRoleGuard(AddKitchenPartnerScreen);
const ManageKitchenPartnersScreenGuarded = withAdminRoleGuard(ManageKitchenPartnersScreen);
const EditKitchenScreenGuarded = withAdminRoleGuard(EditKitchenScreen);
const DailyMilkComplaintAdminInboxScreenGuarded = withAdminRoleGuard(DailyMilkComplaintAdminInboxScreen);

const StackNavigator = () => {
  const Stack = createNativeStackNavigator();

  return (
    <Stack.Navigator
      initialRouteName="Login"
      screenOptions={{
        headerShown: false, // Hide header if not needed
        gestureEnabled: true, // Enable swipe gestures
        animationEnabled: true, // Enable animations
      }}
    >
      <Stack.Screen name="Main" component={BottomTabNavigator} />

      {/* Common Screens */}
      <Stack.Screen name="Splash" component={Splash} />
      <Stack.Screen name="Login" component={Login} />
      <Stack.Screen name="ForgotPassword" component={ForgotPassword} />
      <Stack.Screen name="NewUser" component={NewUserGuarded} />
      {/* QA change (CHG-011): public customer sign-up (always creates a USER, 6-char password,
          confirm password). The Login "Sign Up" link used to open the admin-guarded NewUser
          screen, which sent logged-out visitors straight back to Login. */}
      <Stack.Screen name="SignUp" component={SignUp} />

      <Stack.Screen name="TypeListScreen" component={SidebarScreen} />
      <Stack.Screen name="ProductScreen" component={ProductScreen} />
      <Stack.Screen name="NewProduct" component={NewProductGuarded} />

      <Stack.Screen name="QR_Popup" component={QR_Popup} />
      <Stack.Screen name="EachOrderDetails" component={EachOrderDetails} />

      <Stack.Screen
        name="DailyMilkRegistration"
        component={DailyMilkRegistrationScreen}
      />

      {/* Screens */}
      <Stack.Screen name="UserDashboard" component={UserDashboard} />
      <Stack.Screen name="PartnerDashboard" component={PartnerDashboard} />
      <Stack.Screen name="AdminDashboard" component={AdminDashboardGuarded} />

      <Stack.Screen
        name="AdminDashboardScreen"
        component={AdminDashboardScreenGuarded}
      />

      <Stack.Screen
        name="DailyMilkRegistrationApprovalScreen"
        component={DailyMilkRegistrationApprovalScreenGuarded}
      />

      <Stack.Screen
        name="ManageDailyMilkRegistrationScreen"
        component={ManageDailyMilkRegistrationScreenGuarded}
      />

      <Stack.Screen name="ManageUsersScreen" component={ManageUsersScreenGuarded} />
      <Stack.Screen name="PartnerApplicationApproval" component={PartnerApplicationApprovalScreenGuarded} />
      <Stack.Screen name="AdminFeatureSettings" component={AdminFeatureSettingsScreenGuarded} />
      <Stack.Screen name="DailyMilkCancellationRequests" component={DailyMilkCancellationRequestsScreenGuarded} />
      <Stack.Screen
        name="PartnerUserMappingScreen"
        component={PartnerUserMappingScreenGuarded}
      />

      <Stack.Screen
        name="ViewPartnerUserMappingScreen"
        component={ViewPartnerUserMappingScreenGuarded}
      />


      <Stack.Screen
        name="ViewPartnerOrderScreen"
        component={ViewPartnerOrderScreenGuarded}
      />


      <Stack.Screen
        name="ViewDailyMilkRegisteredUsersScreen"
        component={ViewDailyMilkUsersGuarded}
      />

      <Stack.Screen
        name="ViewDailyMilkDeliveryOrdersScreen"
        component={ViewDailyMilkDeliveryOrdersScreen}
      />

      <Stack.Screen
        name="ViewFastDeliveryOrdersScreen"
        component={ViewFastDeliveryOrdersScreen}
      />

      <Stack.Screen
        name="ViewCartScreen"
        component={ViewCartScreen}
      />



      <Stack.Screen
        name="OfferCreateScreen"
        component={OfferCreationPageGuarded}
      />

      <Stack.Screen
        name="OfferViewScreen"
        component={ViewOffersPageGuarded}
      />



      <Stack.Screen
        name="Products_New"
        component={ProductsNewScreenGuarded}
      />

      <Stack.Screen
        name="Products_List_Screen"
        component={ProductsListScreenGuarded}
      />



      <Stack.Screen
        name="Prod"
        component={ProductViewMainGuarded}
      />

      {/* QA change (CHG-010): this is the customer product details page (opened from product
          cards, cart items and favourites). It was wrapped in withAdminRoleGuard, which logged
          every customer out and sent them to Login when they tapped a product. Admin-only
          actions inside the page are already gated by ROLE (ProductView / ProductVariantCard),
          and the variant edit screen stays guarded. */}
      <Stack.Screen name="ProductAndVariantScreen" component={ProductAndVariantScreen} />

      <Stack.Screen name="ProductVariantEditScreen" component={VariantEditScreenGuarded} />
      <Stack.Screen name="MyOrdersScreen" component={MyOrdersScreen} />
      <Stack.Screen name="RaiseTicket" component={RaiseTicketScreen} />
      <Stack.Screen name="DailyMilk_AccountsManage" component={DailyMilkAccountsManageGuarded} />
      <Stack.Screen name="DailyMilk_User_AccountsManage" component={DailyMilkUserAccountsManageGuarded} />
      <Stack.Screen name="DailyMilkStatus_Admin" component={DailyMilkStatusScreenGuarded} />
      <Stack.Screen name="FavoritesScreen" component={FavoritesScreen} />
      <Stack.Screen name="UserDetailsUpdateScreen" component={UserDetailsUpdateScreen} />
      <Stack.Screen name="DailyMilkPayment" component={DailyMilkPayment} />
      <Stack.Screen name="DailyMilkBirthdayList" component={DailyMilkBirthdayListGuarded} />

      <Stack.Screen
        name="PregnancyApplication"
        component={PregnancyApplication}
        options={{ title: 'Pregnancy Application' }}
      />

      <Stack.Screen
        name="PregnancyApplications"
        component={PregnancyApplications}
        options={{ title: 'Pregnancy Applications' }}
      />

      <Stack.Screen
        name="ApplicationDetails"
        component={ApplicationDetails} // You'll need to create this screen
        options={{ title: 'Application Details' }}
      />




      <Stack.Screen
        name="AdminPregnancyApproval"
        component={AdminPregnancyApprovalGuarded}
        options={{ title: 'Pregnancy Application Approval' }}
      />


      <Stack.Screen
        name="DailyMilkBookingScreen"
        component={DailyMilkBooking}
        options={{ title: 'Daily Milk Booking' }}
      />

      <Stack.Screen
        name="DailyMilkActiveBookingScreen"
        component={DailyMilkActiveBookings}
        options={{ title: 'Daily Milk Active Bookings' }}
      />

      <Stack.Screen
        name="PartnerLandingScreen"
        component={PartnerLanding}
        options={{ title: 'Partner Orders View' }}
      />


      <Stack.Screen
        name="GroceryOrdersDashboard"
        component={GroceryOrdersDashboardGuarded}
        options={{ title: 'Grocery Orders Dashboard' }}
      />

      <Stack.Screen
        name="FastDeliveryPartnerPayoutDashboard"
        component={FastDeliveryPartnerPayoutDashboardGuarded}
        options={{ title: "Fast Delivery Partner Payout Dashboard" }}
      />

      <Stack.Screen
        name="FastDeliveryPartnerPaymentApprovalScreen"
        component={FastDeliveryPartnerPaymentApprovalScreenGuarded}
        options={{ title: "Fast Delivery Partner Payment Approval" }}
      />

      <Stack.Screen
        name="ProductReturnAdminScreen"
        component={ProductReturnAdminScreenGuarded}
        options={{ title: 'Return Orders Dashboard' }}
      />

      <Stack.Screen
        name="DailyMilk_Dashboard_Admin"
        component={DailyMilkDashboardAdminGuarded}
        options={{ title: 'Daily Milk Status Dashboard' }}
      />

      <Stack.Screen
        name="DailyMilkProductsManageScreen"
        component={DailyMilkProductsManageScreenGuarded}
        options={{ title: 'Daily Milk Products' }}
      />

      <Stack.Screen
        name="AddKitchenPartnerScreen"
        component={AddKitchenPartnerScreenGuarded}
        options={{ title: 'Add Kitchen Partner' }}
      />

      <Stack.Screen
        name="ManageKitchenPartnersScreen"
        component={ManageKitchenPartnersScreenGuarded}
        options={{ title: 'Manage Kitchen Partners' }}
      />

      <Stack.Screen
        name="EditKitchenScreen"
        component={EditKitchenScreenGuarded}
        options={{ title: 'Edit Kitchen' }}
      />

      <Stack.Screen
        name="DearKitchenDetailScreen"
        component={DearKitchenDetailScreen}
        options={{ title: 'Dear Kitchen' }}
      />

      <Stack.Screen
        name="DearKitchenCheckoutScreen"
        component={DearKitchenCheckoutScreen}
        options={{ title: 'Dear Kitchen Checkout' }}
      />

      <Stack.Screen
        name="DailyMilkComplaintChat"
        component={DailyMilkComplaintChatScreen}
        options={{ title: 'Daily Milk Complaint' }}
      />

      <Stack.Screen
        name="DailyMilkComplaintAdminInbox"
        component={DailyMilkComplaintAdminInboxScreenGuarded}
        options={{ title: 'Daily Milk Complaints' }}
      />

    </Stack.Navigator>
  );
};


export default StackNavigator;
