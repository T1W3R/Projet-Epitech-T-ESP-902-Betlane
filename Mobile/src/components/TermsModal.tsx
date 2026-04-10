import React, { useRef, useState } from "react";
import {
  Modal,
  View,
  Text,
  ScrollView,
  Pressable,
  StyleSheet,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  Color,
  FontFamily,
  FontSize,
  Border,
  Padding,
} from "../../GlobalStyles";

type TermsModalProps = {
  visible: boolean;
  onClose: () => void;
};

type TermsSection = {
  title: string;
  body: string;
};

type TermsSectionGroup = {
  title: string;
  sections: TermsSection[];
};

const TERMS_SECTION_GROUPS: TermsSectionGroup[] = [
  {
    title: "Politique de Confidentialité",
    sections: [
      {
        title: "1. Données collectées",
        body: "Nous collectons :\n- Adresse email\n- Pseudo\n- Date de naissance\n- Données de jeu",
      },
      {
        title: "2. Finalité",
        body: "Ces données permettent :\n- La création du compte\n- Le fonctionnement du jeu\n- La gestion des utilisateurs",
      },
      {
        title: "3. Conservation",
        body: "- Compte actif : durée d'utilisation\n- Compte inactif : suppression après 3 ans\n- Données de jeu : 1 an",
      },
      {
        title: "4. Partage des données",
        body: "Les données ne sont pas vendues.\nElles peuvent être traitées par des prestataires techniques (hébergement, analytics).",
      },
      {
        title: "5. Droits des utilisateurs",
        body: "Conformément au RGPD, vous pouvez :\n- accéder à vos données\n- demander leur modification\n- demander leur suppression",
      },
      {
        title: "6. Mineurs",
        body: "Les utilisateurs de moins de 15 ans doivent obtenir une autorisation parentale.",
      },
      {
        title: "7. Sécurité",
        body: "Des mesures techniques sont mises en place pour protéger les données.",
      },
      {
        title: "8. Contact",
        body: "Pour toute demande : contact@betlane.app",
      },
    ],
  },
  {
    title: "Règlement du jeu",
    sections: [
      {
        title: "1. Organisation",
        body: "Le jeu est organisé par l'éditeur de l'application Betlane.",
      },
      {
        title: "2. Conditions de participation",
        body: "- Jeu gratuit et sans obligation d'achat\n- Accessible aux personnes physiques\n- Âge minimum : 15 ans (ou autorisation parentale)",
      },
      {
        title: "3. Principe",
        body: "Betlane est une application de pronostics sportifs.\nLes utilisateurs réalisent des pronostics et gagnent des points en fonction de leurs résultats.",
      },
      {
        title: "4. Système de points",
        body: "Les points sont attribués selon la précision des pronostics.\nExemple :\n- Bon vainqueur : X points\n- Podium exact : X points",
      },
      {
        title: "5. Classement",
        body: "Les joueurs sont classés en fonction de leur score.",
      },
      {
        title: "6. Désignation des gagnants",
        body: "Les gagnants sont désignés à la fin de chaque période (course, semaine ou saison).",
      },
      {
        title: "7. Lots",
        body: "Les récompenses peuvent être :\n- Biens matériels\n- Récompenses numériques\nLes lots :\n- Ne sont pas échangeables contre de l'argent\n- Sont attribués selon disponibilité",
      },
      {
        title: "8. Gratuité",
        body: "La participation est entièrement gratuite et ne nécessite aucun paiement.",
      },
      {
        title: "9. Responsabilité",
        body: "Betlane ne pourra être tenu responsable en cas :\n- De bug technique\n- D'erreur exceptionnelle de classement",
      },
      {
        title: "10. Acceptation",
        body: "La participation implique l'acceptation du présent règlement.",
      },
    ],
  },
  {
    title: "Conditions Générales d'Utilisation (CGU)",
    sections: [
      {
        title: "1. Objet",
        body: "Les présentes Conditions Générales d'Utilisation (CGU) ont pour objet de définir les modalités d'accès et d'utilisation de l'application mobile \"Betlane\", application de pronostics sportifs gratuite.",
      },
      {
        title: "2. Acceptation",
        body: "L'inscription et l'utilisation de l'application impliquent l'acceptation pleine et entière des présentes CGU.",
      },
      {
        title: "3. Accès à l'application",
        body: "L'application Betlane est accessible gratuitement à tout utilisateur disposant d'un accès à Internet.\nAucun paiement n'est requis pour participer aux jeux.",
      },
      {
        title: "4. Compte utilisateur",
        body: "Pour accéder aux fonctionnalités, l'utilisateur doit créer un compte.\nIl s'engage à :\n- Fournir des informations exactes\n- Ne pas usurper l'identité d'un tiers\n- Sécuriser ses identifiants",
      },
      {
        title: "5. Utilisation du service",
        body: "L'utilisateur s'engage à :\n- Utiliser l'application de manière loyale\n- Ne pas exploiter de bugs\n- Ne pas tricher dans les pronostics",
      },
      {
        title: "6. Suspension / suppression de compte",
        body: "Betlane se réserve le droit de suspendre ou supprimer tout compte en cas de :\n- Fraude\n- Non-respect des CGU\n- Comportement abusif",
      },
      {
        title: "7. Responsabilité",
        body: "Betlane ne pourra être tenu responsable :\n- Des interruptions de service\n- Des erreurs techniques\n- Des pertes de données",
      },
      {
        title: "8. Propriété intellectuelle",
        body: "Tous les contenus de l'application sont protégés. Toute reproduction est interdite.",
      },
      {
        title: "9. Non-affiliation",
        body: "Betlane est une application non officielle et n'est affiliée à aucune organisation sportive.",
      },
      {
        title: "10. Modification",
        body: "Les CGU peuvent être modifiées à tout moment.",
      },
      {
        title: "11. Droit applicable",
        body: "Les présentes CGU sont soumises au droit français.",
      },
    ],
  },
];

export default function TermsModal({ visible, onClose }: TermsModalProps) {
  const scrollRef = useRef<ScrollView>(null);
  const [showScrollTop, setShowScrollTop] = useState(false);
  const insets = useSafeAreaInsets();
  const topInset = Math.max(insets.top, Padding.padding_12);
  const bottomInset = Math.max(insets.bottom, Padding.padding_12);

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={onClose}
    >
      <View style={[styles.container, { paddingTop: topInset }]}>
        <View style={styles.header}>
          <Text style={styles.title}>Conditions d'utilisation</Text>
          <Pressable onPress={onClose} style={styles.closeButton}>
            <Text style={styles.closeButtonText}>Fermer</Text>
          </Pressable>
        </View>

        <ScrollView
          ref={scrollRef}
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          onScroll={(event) => {
            const shouldShow = event.nativeEvent.contentOffset.y > 220;
            if (shouldShow !== showScrollTop) {
              setShowScrollTop(shouldShow);
            }
          }}
          scrollEventThrottle={16}
        >
          <Text style={styles.intro}>
            En créant un compte et en utilisant l'application, vous acceptez les
            présentes conditions.
          </Text>
          {TERMS_SECTION_GROUPS.map((group) => (
            <View key={group.title} style={styles.sectionGroup}>
              <Text style={styles.groupTitle}>{group.title}</Text>
              {group.sections.map((section) => (
                <View
                  key={`${group.title}-${section.title}`}
                  style={styles.section}
                >
                  <Text style={styles.sectionTitle}>{section.title}</Text>
                  <Text style={styles.sectionText}>{section.body}</Text>
                </View>
              ))}
            </View>
          ))}
        </ScrollView>
        {showScrollTop ? (
          <Pressable
            onPress={() => scrollRef.current?.scrollTo({ y: 0, animated: true })}
            style={[styles.scrollTopButton, { bottom: bottomInset + 12 }]}
          >
            <Text style={styles.scrollTopButtonText}>↑</Text>
          </Pressable>
        ) : null}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Color.colorGray100,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: Padding.padding_16,
    paddingVertical: Padding.padding_12,
    borderBottomWidth: 1,
    borderBottomColor: Color.colorGray400,
    gap: Padding.padding_12,
  },
  title: {
    flex: 1,
    color: Color.colorWhite,
    fontFamily: FontFamily.interBold,
    fontSize: FontSize.fs_20,
  },
  closeButton: {
    backgroundColor: Color.colorGray200,
    borderWidth: 1,
    borderColor: Color.colorGray400,
    borderRadius: Border.br_6,
    paddingVertical: Padding.padding_8,
    paddingHorizontal: Padding.padding_12,
  },
  closeButtonText: {
    color: Color.colorWhite,
    fontFamily: FontFamily.interSemiBold,
    fontSize: FontSize.fs_14,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: Padding.padding_16,
    gap: Padding.padding_12,
    paddingBottom: Padding.padding_24 + 72,
  },
  intro: {
    color: Color.colorGray500,
    fontFamily: FontFamily.interRegular,
    fontSize: FontSize.fs_14,
    lineHeight: 21,
  },
  sectionGroup: {
    marginTop: Padding.padding_8,
    gap: Padding.padding_12,
  },
  groupTitle: {
    color: Color.colorWhite,
    fontFamily: FontFamily.interBold,
    fontSize: FontSize.fs_17,
  },
  section: {
    backgroundColor: Color.colorGray200,
    borderWidth: 1,
    borderColor: Color.colorGray400,
    borderRadius: Border.br_6,
    padding: Padding.padding_12,
    gap: Padding.padding_8,
  },
  sectionTitle: {
    color: Color.colorWhite,
    fontFamily: FontFamily.interBold,
    fontSize: FontSize.fs_16,
  },
  sectionText: {
    color: Color.colorGray500,
    fontFamily: FontFamily.interRegular,
    fontSize: FontSize.fs_14,
    lineHeight: 20,
  },
  scrollTopButton: {
    position: "absolute",
    right: Padding.padding_16,
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Color.colorGray200,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: Color.colorGray400,
  },
  scrollTopButtonText: {
    color: Color.colorWhite,
    fontFamily: FontFamily.interBold,
    fontSize: FontSize.fs_20,
    lineHeight: 22,
  },
});
