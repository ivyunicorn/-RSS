
import {
    SlashCommandBuilder,
    EmbedBuilder
} from 'discord.js';

export default {
    data: new SlashCommandBuilder()
        .setName('comeback')
        .setDescription('Announce a KUV group comeback')

        .addStringOption(option =>
            option.setName('group')
                .setDescription('Group name')
                .setRequired(true))

        .addStringOption(option =>
            option.setName('date')
                .setDescription('Comeback date')
                .setRequired(true))

        .addStringOption(option =>
            option.setName('album')
                .setDescription('Album name')
                .setRequired(true))

        .addStringOption(option =>
            option.setName('title-track')
                .setDescription('Title track')
                .setRequired(true))

        .addStringOption(option =>
            option.setName('concept')
                .setDescription('Comeback concept')
                .setRequired(true))

        .addStringOption(option =>
            option.setName('teaser')
                .setDescription('Teaser image URL')
                .setRequired(false))

        .addStringOption(option =>
            option.setName('emoji')
                .setDescription('Your custom Discord emoji')
                .setRequired(false)),

    async execute(interaction) {
        const group = interaction.options.getString('group');
        const date = interaction.options.getString('date');
        const album = interaction.options.getString('album');
        const titleTrack = interaction.options.getString('title-track');
        const concept = interaction.options.getString('concept');
        const teaser = interaction.options.getString('teaser');
        const emoji = interaction.options.getString('emoji') || '💿';

        const embed = new EmbedBuilder()
            .setColor(0xE6A8D7)
            .setTitle(`${emoji} ${group} — COMEBACK ANNOUNCEMENT`)
            .setDescription(
                `**${group} is officially making a comeback!**\n\nGet ready for their next era!`
            )
            .addFields(
                { name: `${emoji} Comeback Date`, value: date, inline: true },
                { name: `${emoji} Album`, value: album, inline: true },
                { name: `${emoji} Title Track`, value: titleTrack, inline: true },
                { name: `${emoji} Concept`, value: concept, inline: true }
            )
            .setFooter({ text: 'KUV Entertainment • Comeback Announcement' })
            .setTimestamp();

        if (teaser && /^https?:\/\/\S+$/i.test(teaser)) {
            embed.setImage(teaser);
        }

        await interaction.reply({ embeds: [embed] });
    }
};
