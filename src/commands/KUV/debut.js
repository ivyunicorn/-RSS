
import {
    SlashCommandBuilder,
    EmbedBuilder
} from 'discord.js';

export default {
    data: new SlashCommandBuilder()
        .setName('debut')
        .setDescription('Announce a new KUV group debut')
        .addStringOption(option =>
            option.setName('group')
                .setDescription('Name of the debuting group')
                .setRequired(true))
        .addStringOption(option =>
            option.setName('date')
                .setDescription('Debut date')
                .setRequired(true))
        .addStringOption(option =>
            option.setName('concept')
                .setDescription('Debut concept')
                .setRequired(true)),

    async execute(interaction) {
        const group = interaction.options.getString('group');
        const date = interaction.options.getString('date');
        const concept = interaction.options.getString('concept');

        const embed = new EmbedBuilder()
            .setTitle(`🌟 ${group} — OFFICIAL DEBUT`)
            .setDescription(`KUV is excited to announce the debut of **${group}**!`)
            .addFields(
                { name: 'Debut Date', value: date, inline: true },
                { name: 'Concept', value: concept, inline: true }
            )
            .setColor(0xE6A8D7)
            .setFooter({ text: 'KUV Entertainment' })
            .setTimestamp();

        await interaction.reply({ embeds: [embed] });
    }
};
